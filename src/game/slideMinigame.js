// 2D-vannsklie minigame i eget <canvas>.
// Spilleren suser nedover tre glitrende vannbaner:
// - Pil venstre/høyre: bytte bane
// - Pil opp / Space:   hoppe (ta høye bonuser eller hoppe over flytende stokker)
// - Pil ned:           dukke (suse under lave bommer og ta lave mynter)

import { getClothingHex, getHatHex, getSkinHex, normalizeAppearance } from './characterConfig.js';

const LANE_COUNT = 3;
const JUMP_DURATION = 0.62;
const DUCK_DURATION = 0.62;

const PICKUP_STYLE = {
  wood: { icon: '🪵', bg: '#d99a4e', border: '#7c4c1b' },
  stone: { icon: '🪨', bg: '#9fb1c4', border: '#465463' },
  copper: { icon: '🔶', bg: '#f29049', border: '#873d10' },
  coin: { icon: '🪙', bg: '#ffd94a', border: '#9c6e00' },
};

export function createSlideMinigame(canvas, callbacks = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Perspektiv-geometri for vannsklien
  const topY = h * 0.19;
  const bottomY = h * 0.96;
  const topHalfW = w * 0.15;
  const bottomHalfW = w * 0.43;
  const playerZ = 0.87; // 0 = horisont øverst, 1 = helt nederst

  let running = false;
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let scrollOffset = 0;
  let spawnTimer = 0;

  let lane = 1; // 0 = venstre, 1 = midten, 2 = høyre
  let visualLane = 1;
  let jumpTimer = 0;
  let duckTimer = 0;
  let splashBlink = 0;

  let appearance = normalizeAppearance();
  let entities = [];
  let popups = [];
  let particles = [];
  let totals = { wood: 0, stone: 0, copper: 0, coins: 0, total: 0 };

  function project(laneFloat, z) {
    const p = Math.pow(Math.max(0, z), 1.32);
    const y = topY + (bottomY - topY) * p;
    const halfW = topHalfW + (bottomHalfW - topHalfW) * p;
    const laneOffset = (laneFloat - 1) * (2 / LANE_COUNT);
    const x = w / 2 + laneOffset * halfW;
    const scale = 0.34 + 0.82 * p;
    return { x, y, halfW, scale };
  }

  function spawnWave() {
    const chosenLane = Math.floor(Math.random() * LANE_COUNT);

    // Legg ut én til to ressurser / mynter
    const roll = Math.random();
    let type = 'wood';
    if (roll < 0.32) type = 'coin';
    else if (roll < 0.56) type = 'wood';
    else if (roll < 0.8) type = 'stone';
    else type = 'copper';

    // Noen bonuser henger høyt så hopp lønner seg!
    const height =
      (type === 'coin' || type === 'copper') && Math.random() < 0.38
        ? 'high'
        : Math.random() < 0.25
          ? 'low'
          : 'mid';

    entities.push({
      kind: 'pickup',
      type,
      lane: chosenLane,
      z: 0.02,
      height,
      collected: false,
    });

    // Av og til en enkel, morsom hindring i en annen bane (eller samme med god tid)
    if (Math.random() < 0.42) {
      const obsLane = (chosenLane + 1 + Math.floor(Math.random() * 2)) % LANE_COUNT;
      const obsType = Math.random() < 0.5 ? 'log' : 'arch';
      entities.push({
        kind: 'obstacle',
        type: obsType,
        lane: obsLane,
        z: 0.0,
        height: obsType === 'log' ? 'low' : 'high',
        hit: false,
      });
    }
  }

  function addBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.38 + Math.random() * 0.2,
        color,
        r: 4 + Math.random() * 4,
      });
    }
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.85 });
  }

  function drawBackground() {
    // Sommerhimmel og mykt vann rundt sklien
    const sky = ctx.createLinearGradient(0, 0, 0, topY + 25);
    sky.addColorStop(0, '#4bb6f0');
    sky.addColorStop(1, '#c9f0ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, topY + 25);

    // Sol
    ctx.fillStyle = '#ffe169';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.09, 34, 0, Math.PI * 2);
    ctx.fill();

    // Tropisk bakgrunn langs sidene av sklien
    const sideGrad = ctx.createLinearGradient(0, topY, 0, h);
    sideGrad.addColorStop(0, '#2c93b8');
    sideGrad.addColorStop(1, '#145a7d');
    ctx.fillStyle = sideGrad;
    ctx.fillRect(0, topY, w, h - topY);

    // Selve vannsklien (trapes med blå gradient)
    const slideGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
    slideGrad.addColorStop(0, '#6ce1ff');
    slideGrad.addColorStop(0.5, '#2ec2f2');
    slideGrad.addColorStop(1, '#1798d6');

    ctx.fillStyle = slideGrad;
    ctx.beginPath();
    ctx.moveTo(w / 2 - topHalfW, topY);
    ctx.lineTo(w / 2 + topHalfW, topY);
    ctx.lineTo(w / 2 + bottomHalfW, bottomY);
    ctx.lineTo(w / 2 - bottomHalfW, bottomY);
    ctx.closePath();
    ctx.fill();

    // Glitrende fartstriper og vannbølger
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 10; i += 1) {
      const z = ((i / 10) + scrollOffset) % 1;
      const pLeft = project(-0.5, z);
      const pRight = project(2.5, z);
      ctx.lineWidth = 2 + z * 5;
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.stroke();
    }

    // Skillelinjer mellom de tre banene
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -scrollOffset * 90;
    for (const divider of [0.5, 1.5]) {
      const topP = project(divider, 0);
      const botP = project(divider, 1);
      ctx.beginPath();
      ctx.moveTo(topP.x, topP.y);
      ctx.lineTo(botP.x, botP.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Ytre sklie-kanter i solgul og hvit
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#ffcf4d';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(w / 2 + side * (topHalfW + 4), topY);
      ctx.lineTo(w / 2 + side * (bottomHalfW + 10), bottomY);
      ctx.stroke();

      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2 + side * (topHalfW + 1), topY);
      ctx.lineTo(w / 2 + side * (bottomHalfW + 4), bottomY);
      ctx.stroke();
    }
  }

  function drawEntity(ent) {
    const pos = project(ent.lane, ent.z);
    const s = pos.scale;

    if (ent.kind === 'pickup') {
      const style = PICKUP_STYLE[ent.type] || PICKUP_STYLE.coin;
      const liftY =
        ent.height === 'high' ? 68 * s : ent.height === 'low' ? 6 * s : 24 * s;

      // Liten skygge på vannet
      ctx.fillStyle = 'rgba(8, 52, 74, 0.28)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 4, 22 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glødende sirkel rundt ressursen
      const drawY = pos.y - liftY - Math.sin(elapsed * 6 + ent.lane) * 5 * s;
      ctx.fillStyle = style.bg;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = Math.max(2, 4 * s);
      ctx.beginPath();
      ctx.arc(pos.x, drawY, 26 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${Math.round(30 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.icon, pos.x, drawY + 2);

      // Liten pil hvis ressursen henger høyt (tips om hopp!)
      if (ent.height === 'high') {
        ctx.fillStyle = '#fff5a8';
        ctx.font = `bold ${Math.round(16 * s)}px system-ui, sans-serif`;
        ctx.fillText('▲', pos.x, drawY - 34 * s);
      }
      return;
    }

    // Hindringer: lav stokk (hopp over!) eller høy bom (dukk under!)
    const barW = 92 * s;
    if (ent.type === 'log') {
      ctx.fillStyle = 'rgba(8, 52, 74, 0.35)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 6, barW * 0.52, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8b572d';
      ctx.strokeStyle = '#523015';
      ctx.lineWidth = Math.max(2, 4 * s);
      ctx.beginPath();
      ctx.roundRect(pos.x - barW / 2, pos.y - 24 * s, barW, 28 * s, 10 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe599';
      ctx.font = `bold ${Math.round(15 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('HOPP ▲', pos.x, pos.y - 34 * s);
    } else {
      // Stolper på sidene + bom oppe i luften
      ctx.fillStyle = '#734b28';
      ctx.fillRect(pos.x - barW / 2, pos.y - 98 * s, 10 * s, 100 * s);
      ctx.fillRect(pos.x + barW / 2 - 10 * s, pos.y - 98 * s, 10 * s, 100 * s);

      ctx.fillStyle = '#d9534f';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.beginPath();
      ctx.roundRect(pos.x - barW / 2 - 4 * s, pos.y - 92 * s, barW + 8 * s, 26 * s, 6 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(15 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('DUKK ▼', pos.x, pos.y - 74 * s);
    }
  }

  function drawPlayer() {
    const pos = project(visualLane, playerZ);
    const jumpProgress = jumpTimer > 0 ? Math.sin((jumpTimer / JUMP_DURATION) * Math.PI) : 0;
    const isDucking = duckTimer > 0;
    const jumpLift = jumpProgress * 82;

    if (splashBlink > 0 && Math.floor(splashBlink * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Vannskygge under baderingen
    ctx.fillStyle = 'rgba(8, 52, 74, 0.35)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 8, 48 - jumpProgress * 12, 18 - jumpProgress * 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Skumspor bak baderingen
    if (jumpProgress < 0.15) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(
          pos.x + (i - 1.5) * 18 + Math.sin(elapsed * 20 + i) * 4,
          pos.y + 18 + Math.cos(elapsed * 16 + i) * 3,
          8,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    const ry = pos.y - jumpLift;

    // Badering
    ctx.fillStyle = '#ff7b47';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(pos.x, ry - 4, 44, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Selve karakteren i riktig hudfarge, klær og hatt!
    const bodyScaleY = isDucking ? 0.58 : 1.0;
    const skin = getSkinHex(appearance.skinTone);
    const cloth = getClothingHex(appearance.clothingColor);
    const hat = getHatHex(appearance.hatColor);

    ctx.fillStyle = cloth;
    ctx.beginPath();
    ctx.roundRect(pos.x - 20, ry - 52 * bodyScaleY, 40, 46 * bodyScaleY, 12);
    ctx.fill();

    const headY = ry - 66 * bodyScaleY;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(pos.x, headY, 19, 0, Math.PI * 2);
    ctx.fill();

    // Hatt/caps om valgt
    if (appearance.hat !== 'none') {
      ctx.fillStyle = hat;
      ctx.beginPath();
      ctx.arc(pos.x, headY - 6, 20, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(pos.x - 25, headY - 8, 50, 7);
    }

    ctx.globalAlpha = 1;
  }

  function update(dt) {
    elapsed += dt;
    scrollOffset = (scrollOffset + dt * 1.45) % 1;

    // Myk overgang mellom banene
    visualLane += (lane - visualLane) * Math.min(1, dt * 14);

    if (jumpTimer > 0) jumpTimer = Math.max(0, jumpTimer - dt);
    if (duckTimer > 0) duckTimer = Math.max(0, duckTimer - dt);
    if (splashBlink > 0) splashBlink = Math.max(0, splashBlink - dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnWave();
      spawnTimer = 0.72 + Math.random() * 0.25;
    }

    const isJumping = jumpTimer > 0.08 && jumpTimer < JUMP_DURATION - 0.08;
    const isDucking = duckTimer > 0.04;

    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const ent = entities[i];
      ent.z += dt * 0.56;

      // Kollisjonssjekk når tingen er rett ved baderingen
      if (Math.abs(ent.z - playerZ) < 0.075 && Math.abs(ent.lane - visualLane) < 0.45) {
        const pos = project(ent.lane, ent.z);

        if (ent.kind === 'pickup' && !ent.collected) {
          const heightMatch =
            ent.height === 'mid' ||
            (ent.height === 'high' && isJumping) ||
            (ent.height === 'low' && !isJumping);

          if (heightMatch) {
            ent.collected = true;
            totals[ent.type === 'coin' ? 'coins' : ent.type] += 1;
            totals.total += 1;

            const style = PICKUP_STYLE[ent.type];
            addBurst(pos.x, pos.y - (ent.height === 'high' ? 50 : 20), style.bg, 10);
            addPopup(
              pos.x,
              pos.y - (ent.height === 'high' ? 70 : 38),
              `+1 ${style.icon}`,
              '#ffffff'
            );

            if (callbacks.onCollect) {
              callbacks.onCollect(ent.type);
            }
            entities.splice(i, 1);
            continue;
          }
        } else if (ent.kind === 'obstacle' && !ent.hit) {
          const cleared =
            (ent.type === 'log' && isJumping) || (ent.type === 'arch' && isDucking);
          if (!cleared) {
            ent.hit = true;
            splashBlink = 0.65;
            addBurst(pos.x, pos.y, '#e3f9ff', 14);
            addPopup(pos.x, pos.y - 45, 'SPLÆSJ!', '#c9f3ff');
            if (callbacks.onSplash) {
              callbacks.onSplash();
            }
          }
        }
      }

      if (ent.z > 1.15) {
        entities.splice(i, 1);
      }
    }

    // Partikler
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 280 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Flytende "+1"-tekster
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const pop = popups[i];
      pop.life -= dt;
      pop.y -= 48 * dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
      }
    }
  }

  function render() {
    drawBackground();

    // Tegn ting bakerst først så perspektivet stemmer
    const sorted = [...entities].sort((a, b) => a.z - b.z);
    for (const ent of sorted) {
      if (ent.z <= playerZ) drawEntity(ent);
    }

    drawPlayer();

    for (const ent of sorted) {
      if (ent.z > playerZ) drawEntity(ent);
    }

    // Partikler
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // "+1"-tekster
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life * 1.4);
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#14445e';
      ctx.lineWidth = 5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function start({ appearance: nextAppearance } = {}) {
    appearance = normalizeAppearance(nextAppearance);
    lane = 1;
    visualLane = 1;
    jumpTimer = 0;
    duckTimer = 0;
    splashBlink = 0;
    spawnTimer = 0.25;
    elapsed = 0;
    entities = [];
    popups = [];
    particles = [];
    totals = { wood: 0, stone: 0, copper: 0, coins: 0, total: 0 };

    running = true;
    lastTime = performance.now();
    render();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    return { ...totals };
  }

  function moveLeft() {
    if (!running) return;
    lane = Math.max(0, lane - 1);
  }

  function moveRight() {
    if (!running) return;
    lane = Math.min(LANE_COUNT - 1, lane + 1);
  }

  function jump() {
    if (!running || jumpTimer > 0) return;
    duckTimer = 0;
    jumpTimer = JUMP_DURATION;
    if (callbacks.onJump) callbacks.onJump();
  }

  function duck() {
    if (!running || duckTimer > 0) return;
    jumpTimer = 0;
    duckTimer = DUCK_DURATION;
    if (callbacks.onDuck) callbacks.onDuck();
  }

  return {
    start,
    stop,
    moveLeft,
    moveRight,
    jump,
    duck,
    isRunning: () => running,
  };
}
