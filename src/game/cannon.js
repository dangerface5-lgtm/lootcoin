// «Kanon» — fartsfylt 10-baners kanonduell!
// - Beveg deg på 10 faste plasser (0..9) med ← / → (eller A / D / mobilknapper).
// - Skyt kanonkule med Space (eller ↑ / Enter / Skyt-knapp) med kort omladingstid (0,65 sek).
// - 3 deknings-objekter midt på banen som du kan gjemme deg bak (tåler flere treff før de ryker!).
// - Støtter både 🤖 Treningsduell mot Robot-kapteinen og ⚔️ Live multiplayer-duell mot en venn!

export const CANNON_LANES = 10;
const FIRE_COOLDOWN_SEC = 0.65;
const MAX_HP = 3;
const BALL_SPEED = 1.15; // normaliserte banehøyder per sekund (0 -> 1 på ~0,87 sek)

function createInitialObstacles() {
  return [
    { id: 'obs-left', lane: 1, widthLanes: 2, yNorm: 0.48, hp: 3, maxHp: 3, kind: 'crate', label: 'Kasse' },
    { id: 'obs-mid', lane: 4, widthLanes: 2, yNorm: 0.5, hp: 5, maxHp: 5, kind: 'stone', label: 'Steinmur' },
    { id: 'obs-right', lane: 7, widthLanes: 2, yNorm: 0.48, hp: 3, maxHp: 3, kind: 'barrel', label: 'Tønne' },
  ];
}

export function createCannonGame(canvas, callbacks = {}) {
  const ctx = canvas.getContext('2d');
  const {
    onFire = null,
    onMove = null,
    onHitOpponent = null,
    onObstacleDamaged = null,
    onMatchEnd = null,
    onStatus = null,
  } = callbacks;

  let running = false;
  let rafId = null;
  let lastTs = 0;
  let mode = 'bot'; // 'bot' | 'multiplayer'
  let myName = 'Deg';
  let oppName = 'Robot-kaptein';

  let myLane = 4;
  let myVisualLane = 4;
  let oppLane = 5; // I motstanderens visning (speiles på vår skjerm som 9 - oppLane!)
  let oppVisualLane = 5;

  let myHp = MAX_HP;
  let oppHp = MAX_HP;
  let myCooldown = 0;
  let oppCooldown = 0;
  let myRecoil = 0;
  let oppRecoil = 0;
  let myHitFlash = 0;
  let oppHitFlash = 0;
  let shakeTimer = 0;

  let obstacles = createInitialObstacles();
  let balls = []; // { from: 'me'|'opp', lane, yNorm, speed, id }
  let particles = [];
  let botDecisionTimer = 0.6;
  let botTargetLane = 5;
  let matchEnded = false;

  function emitStatus() {
    if (typeof onStatus === 'function') {
      onStatus({
        myHp,
        oppHp,
        myName,
        oppName,
        myLane,
        oppLane,
        cooldownRatio: Math.max(0, Math.min(1, myCooldown / FIRE_COOLDOWN_SEC)),
        mode,
      });
    }
  }

  function spawnParticles(x, y, color, count = 10, speed = 130) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 4.5,
        color,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
      });
    }
  }

  function laneToX(laneFloat, padX, usableW) {
    const laneW = usableW / CANNON_LANES;
    return padX + (laneFloat + 0.5) * laneW;
  }

  function finishMatch(iWon, reason = '') {
    if (matchEnded) return;
    matchEnded = true;
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    emitStatus();
    if (typeof onMatchEnd === 'function') {
      onMatchEnd({ won: iWon, myHp, oppHp, oppName, mode, reason });
    }
  }

  function moveLeft() {
    if (!running || matchEnded) return;
    if (myLane > 0) {
      myLane -= 1;
      if (typeof onMove === 'function') onMove(myLane);
      emitStatus();
    }
  }

  function moveRight() {
    if (!running || matchEnded) return;
    if (myLane < CANNON_LANES - 1) {
      myLane += 1;
      if (typeof onMove === 'function') onMove(myLane);
      emitStatus();
    }
  }

  function fire() {
    if (!running || matchEnded || myCooldown > 0) return false;
    myCooldown = FIRE_COOLDOWN_SEC;
    myRecoil = 1.0;
    balls.push({
      id: `m-${Date.now()}-${Math.random()}`,
      from: 'me',
      lane: myLane,
      yNorm: 0.86,
      speed: -BALL_SPEED,
    });
    const w = canvas.width;
    const h = canvas.height;
    const padX = Math.max(20, w * 0.05);
    const mx = laneToX(myLane, padX, w - padX * 2);
    spawnParticles(mx, h * 0.86, '#fde047', 10, 120);
    spawnParticles(mx, h * 0.86, '#cbd5e1', 7, 70);
    if (typeof onFire === 'function') onFire(myLane);
    emitStatus();
    return true;
  }

  function fireOpponent(oppOwnLane) {
    if (!running || matchEnded) return;
    // Speilet bane så venstre på motstanders skjerm er høyre på vår (ekte ansikt-til-ansikt duell!)
    const viewLane = Math.max(0, Math.min(CANNON_LANES - 1, CANNON_LANES - 1 - oppOwnLane));
    oppLane = viewLane;
    oppRecoil = 1.0;
    oppCooldown = FIRE_COOLDOWN_SEC;
    balls.push({
      id: `o-${Date.now()}-${Math.random()}`,
      from: 'opp',
      lane: viewLane,
      yNorm: 0.14,
      speed: BALL_SPEED,
    });
    const w = canvas.width;
    const h = canvas.height;
    const padX = Math.max(20, w * 0.05);
    const ox = laneToX(viewLane, padX, w - padX * 2);
    spawnParticles(ox, h * 0.14, '#fb923c', 10, 120);
    spawnParticles(ox, h * 0.14, '#cbd5e1', 7, 70);
  }

  function setOpponentLane(oppOwnLane) {
    oppLane = Math.max(0, Math.min(CANNON_LANES - 1, CANNON_LANES - 1 - oppOwnLane));
  }

  function applyRemoteHitOnOpponent(newOppHp) {
    oppHp = Math.max(0, Number(newOppHp));
    oppHitFlash = 1.0;
    shakeTimer = 0.18;
    emitStatus();
    if (oppHp <= 0) {
      finishMatch(true, 'Du traff alle 3 skuddene!');
    }
  }

  function applyRemoteObstacleState(obsId, hp) {
    const found = obstacles.find((o) => o.id === obsId);
    if (found) found.hp = Math.max(0, Number(hp));
  }

  function updateBot(dt) {
    oppCooldown = Math.max(0, oppCooldown - dt);
    botDecisionTimer -= dt;

    // Unngå innkommende kanonkuler som ikke stoppes av hindringer!
    const threat = balls.find(
      (b) => b.from === 'me' && b.yNorm < 0.62 && b.yNorm > 0.14 && b.lane === oppLane
    );
    if (threat) {
      const obsBlocking = obstacles.some(
        (o) => o.hp > 0 && threat.lane >= o.lane && threat.lane < o.lane + o.widthLanes
      );
      if (!obsBlocking) {
        botTargetLane = oppLane > 4 ? oppLane - 2 : oppLane + 2;
        botTargetLane = Math.max(0, Math.min(CANNON_LANES - 1, botTargetLane));
      }
    }

    if (botDecisionTimer <= 0) {
      botDecisionTimer = 0.34 + Math.random() * 0.38;
      if (oppLane < botTargetLane) oppLane += 1;
      else if (oppLane > botTargetLane) oppLane -= 1;
      else if (Math.random() < 0.65) {
        // Sikt mot spilleren eller en åpen bane
        const offset = Math.floor(Math.random() * 3) - 1;
        botTargetLane = Math.max(0, Math.min(CANNON_LANES - 1, myLane + offset));
      } else {
        botTargetLane = Math.floor(Math.random() * CANNON_LANES);
      }

      if (oppCooldown <= 0 && Math.abs(oppLane - myLane) <= 2 && Math.random() < 0.68) {
        const oppOwnLane = CANNON_LANES - 1 - oppLane;
        fireOpponent(oppOwnLane);
      }
    }
  }

  function step(dt) {
    myCooldown = Math.max(0, myCooldown - dt);
    myRecoil = Math.max(0, myRecoil - dt * 4.5);
    oppRecoil = Math.max(0, oppRecoil - dt * 4.5);
    myHitFlash = Math.max(0, myHitFlash - dt * 3.5);
    oppHitFlash = Math.max(0, oppHitFlash - dt * 3.5);
    shakeTimer = Math.max(0, shakeTimer - dt);

    const smooth = 1 - Math.exp(-22 * dt);
    myVisualLane += (myLane - myVisualLane) * smooth;
    oppVisualLane += (oppLane - oppVisualLane) * smooth;

    if (mode === 'bot') {
      updateBot(dt);
    }

    const w = canvas.width;
    const h = canvas.height;
    const padX = Math.max(20, w * 0.05);
    const usableW = w - padX * 2;

    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const b = balls[i];
      b.yNorm += b.speed * dt;
      const bx = laneToX(b.lane, padX, usableW);
      const by = b.yNorm * h;

      // Røykspor bak kanonkulen
      if (Math.random() < 0.5) {
        particles.push({
          x: bx + (Math.random() - 0.5) * 4,
          y: by,
          vx: (Math.random() - 0.5) * 18,
          vy: (Math.random() - 0.5) * 18,
          r: 3 + Math.random() * 2.5,
          color: b.from === 'me' ? '#e2e8f0' : '#fed7aa',
          life: 0.25,
          maxLife: 0.25,
        });
      }

      // Sjekk kollisjon med de 3 deknings-objektene!
      let hitObs = null;
      for (const o of obstacles) {
        if (o.hp <= 0) continue;
        if (b.lane >= o.lane && b.lane < o.lane + o.widthLanes && Math.abs(b.yNorm - o.yNorm) < 0.055) {
          hitObs = o;
          break;
        }
      }
      if (hitObs) {
        hitObs.hp = Math.max(0, hitObs.hp - 1);
        spawnParticles(bx, by, hitObs.kind === 'stone' ? '#94a3b8' : '#b45309', hitObs.hp === 0 ? 18 : 10, 145);
        shakeTimer = 0.08;
        balls.splice(i, 1);
        if (mode === 'multiplayer' && b.from === 'me' && typeof onObstacleDamaged === 'function') {
          onObstacleDamaged(hitObs.id, hitObs.hp);
        }
        continue;
      }

      // Sjekk treff på motstander (øverst)
      if (b.from === 'me' && b.yNorm <= 0.13) {
        if (b.lane === oppLane) {
          spawnParticles(bx, h * 0.12, '#ef4444', 18, 175);
          spawnParticles(bx, h * 0.12, '#fde047', 12, 150);
          oppHitFlash = 1.0;
          shakeTimer = 0.2;
          if (mode === 'bot') {
            oppHp = Math.max(0, oppHp - 1);
            emitStatus();
            if (oppHp <= 0) finishMatch(true, 'Du vant duellen mot Robot-kapteinen!');
          }
          // I multiplayer avgjør den som blir truffet sitt eget liv (unngår dobbeltelling!)
        }
        balls.splice(i, 1);
        continue;
      }

      // Sjekk treff på MEG (nederst)
      if (b.from === 'opp' && b.yNorm >= 0.87) {
        if (b.lane === myLane) {
          myHp = Math.max(0, myHp - 1);
          myHitFlash = 1.0;
          shakeTimer = 0.24;
          spawnParticles(bx, h * 0.88, '#ef4444', 18, 175);
          spawnParticles(bx, h * 0.88, '#fde047', 12, 150);
          if (mode === 'multiplayer' && typeof onHitOpponent === 'function') {
            onHitOpponent(myHp);
          }
          emitStatus();
          if (myHp <= 0) {
            finishMatch(false, `${oppName} traff alle 3 skuddene!`);
          }
        }
        balls.splice(i, 1);
        continue;
      }

      if (b.yNorm < -0.05 || b.yNorm > 1.05) {
        balls.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }

    emitStatus();
  }

  function drawCannon(x, y, facingUp, colorMain, recoil, hitFlash) {
    ctx.save();
    ctx.translate(x, y + (facingUp ? recoil * 10 : -recoil * 10));

    // Skygge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hjul
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-20, -6, 8, 16);
    ctx.fillRect(12, -6, 8, 16);

    // Kanonløp
    ctx.fillStyle = hitFlash > 0 ? '#ef4444' : '#1e293b';
    ctx.beginPath();
    if (facingUp) {
      ctx.roundRect(-9, -30, 18, 34, 6);
    } else {
      ctx.roundRect(-9, -4, 18, 34, 6);
    }
    ctx.fill();

    // Metallring rundt løp
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-11, facingUp ? -24 : 18, 22, 5);

    // Selve vognen / basen
    ctx.fillStyle = hitFlash > 0 ? '#fca5a5' : colorMain;
    ctx.beginPath();
    ctx.arc(0, 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  function drawObstacle(o, padX, usableW, h) {
    if (o.hp <= 0) return;
    const laneW = usableW / CANNON_LANES;
    const ox = padX + o.lane * laneW + 4;
    const ow = o.widthLanes * laneW - 8;
    const oh = Math.max(30, h * 0.08);
    const oy = o.yNorm * h - oh / 2;

    ctx.save();
    // Skygge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.roundRect(ox, oy + 7, ow, oh, 10);
    ctx.fill();

    // Hovedfarge basert på type
    const bg = o.kind === 'stone' ? '#64748b' : o.kind === 'barrel' ? '#b45309' : '#92400e';
    const top = o.kind === 'stone' ? '#94a3b8' : o.kind === 'barrel' ? '#d97706' : '#b45309';
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(ox, oy, ow, oh, 10);
    ctx.fill();

    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.roundRect(ox + 3, oy + 3, ow - 6, oh * 0.45, 8);
    ctx.fill();

    ctx.strokeStyle = o.kind === 'stone' ? '#e2e8f0' : '#fef3c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ox, oy, ow, oh, 10);
    ctx.stroke();

    // Sprekker når den tar skade
    const dmgRatio = 1 - o.hp / o.maxHp;
    if (dmgRatio > 0) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ox + ow * 0.35, oy + 4);
      ctx.lineTo(ox + ow * 0.48, oy + oh * 0.55);
      ctx.lineTo(ox + ow * 0.38, oy + oh - 4);
      if (dmgRatio > 0.45) {
        ctx.moveTo(ox + ow * 0.68, oy + 6);
        ctx.lineTo(ox + ow * 0.56, oy + oh * 0.6);
        ctx.lineTo(ox + ow * 0.72, oy + oh - 4);
      }
      ctx.stroke();
    }

    // HP-prikker oppå deknings-objektet
    const dots = o.hp;
    const dotGap = 10;
    const startX = ox + ow / 2 - ((dots - 1) * dotGap) / 2;
    for (let i = 0; i < dots; i += 1) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(startX + i * dotGap, oy + oh / 2 + 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    const w = canvas.width;
    const h = canvas.height;
    const padX = Math.max(20, w * 0.05);
    const usableW = w - padX * 2;
    const laneW = usableW / CANNON_LANES;

    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeTimer * 28;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Bakgrunn — varm eventyr-duellplass
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#9bd178');
    grad.addColorStop(0.5, '#e8d7a9');
    grad.addColorStop(1, '#8ec96e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 10 tydelige baner (annenhver svakt markert så du ser alle 10 plassene!)
    for (let i = 0; i < CANNON_LANES; i += 1) {
      const lx = padX + i * laneW;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(30, 41, 59, 0.06)';
      ctx.fillRect(lx, h * 0.05, laneW, h * 0.9);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, h * 0.05);
      ctx.lineTo(lx, h * 0.95);
      ctx.stroke();

      // Små banetall 1..10 i bunnen så du ser posisjonen!
      ctx.fillStyle = i === myLane ? '#1d4ed8' : 'rgba(30, 41, 59, 0.48)';
      ctx.font = i === myLane ? 'bold 13px system-ui, sans-serif' : '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), lx + laneW / 2, h * 0.97);
    }

    // Midtlinje
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(padX, h * 0.5);
    ctx.lineTo(w - padX, h * 0.5);
    ctx.stroke();
    ctx.restore();

    // Fremhev din egen aktive bane svakt
    ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
    ctx.fillRect(padX + myLane * laneW, h * 0.72, laneW, h * 0.22);

    // 3 deknings-objekter
    for (const o of obstacles) {
      drawObstacle(o, padX, usableW, h);
    }

    // Kanonkuler
    for (const b of balls) {
      const bx = laneToX(b.lane, padX, usableW);
      const by = b.yNorm * h;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.arc(bx, by + 5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.from === 'me' ? '#1e293b' : '#7c2d12';
      ctx.beginPath();
      ctx.arc(bx, by, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.from === 'me' ? '#38bdf8' : '#fb923c';
      ctx.beginPath();
      ctx.arc(bx - 3, by - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Motstander-kanon (øverst) og min kanon (nederst)
    drawCannon(laneToX(oppVisualLane, padX, usableW), h * 0.12, false, '#dc2626', oppRecoil, oppHitFlash);
    drawCannon(laneToX(myVisualLane, padX, usableW), h * 0.88, true, '#2563eb', myRecoil, myHitFlash);

    // Partikler
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Liten omladingsbar rett under din kanon
    if (myCooldown > 0) {
      const bx = laneToX(myVisualLane, padX, usableW);
      const ratio = 1 - myCooldown / FIRE_COOLDOWN_SEC;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
      ctx.fillRect(bx - 18, h * 0.935, 36, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 18, h * 0.935, 36 * ratio, 5);
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function start(opts = {}) {
    mode = opts.mode === 'multiplayer' ? 'multiplayer' : 'bot';
    myName = opts.myName || 'Deg';
    oppName = opts.oppName || (mode === 'bot' ? 'Robot-kaptein' : 'Motstander');
    myLane = 4;
    myVisualLane = 4;
    oppLane = 5;
    oppVisualLane = 5;
    myHp = MAX_HP;
    oppHp = MAX_HP;
    myCooldown = 0;
    oppCooldown = 0.6;
    myRecoil = 0;
    oppRecoil = 0;
    myHitFlash = 0;
    oppHitFlash = 0;
    shakeTimer = 0;
    obstacles = createInitialObstacles();
    balls = [];
    particles = [];
    botDecisionTimer = 0.55;
    botTargetLane = 4;
    matchEnded = false;
    running = true;
    lastTs = 0;
    emitStatus();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    matchEnded = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    start,
    stop,
    moveLeft,
    moveRight,
    fire,
    fireOpponent,
    setOpponentLane,
    applyRemoteHitOnOpponent,
    applyRemoteObstacleState,
  };
}
