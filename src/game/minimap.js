// Minikart som tegner hele verdenen ovenfra i et lite <canvas>-vindu.
// Bruker nøyaktig samme koordinater som 3D-verdenen (worldConfig.js).

import { TOWN_NPCS } from './npcConfig.js';
import {
  ARCADE_SPOT,
  BOMBER_PORTAL,
  CANNON_PORTAL,
  CASINO_SPOT,
  ESCAPE_PORTAL,
  FERRY_ISLAND,
  FERRY_MAINLAND,
  FISHING_SPOT,
  FOUNTAIN_POS,
  GATES,
  GEAR_SHOP_SPOT,
  GOKART_PORTAL,
  JUNGLE_PORTAL,
  LOOT_PORTALS,
  MARKET_SPOT,
  PARK_POND,
  PLAYER_PROPERTY,
  ROADS,
  SLIDE_PORTAL,
  TOWN_HALL,
  VILLAGE_HOUSES,
  ZONES,
  isZoneUnlocked,
} from './worldConfig.js?v=75';

const MAP_MIN_X = -27;
const MAP_MAX_X = 112;
const MAP_MIN_Z = -22;
const MAP_MAX_Z = 24;

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  const toX = (worldX) => ((worldX - MAP_MIN_X) / (MAP_MAX_X - MAP_MIN_X)) * w;
  const toY = (worldZ) => ((worldZ - MAP_MIN_Z) / (MAP_MAX_Z - MAP_MIN_Z)) * h;
  const scaleW = (sizeX) => (sizeX / (MAP_MAX_X - MAP_MIN_X)) * w;
  const scaleH = (sizeZ) => (sizeZ / (MAP_MAX_Z - MAP_MIN_Z)) * h;

  function drawOrganicZone(cx, cz, rx, rz, seed, lobes, amp, fill) {
    const pts = [];
    const steps = 24;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const wave =
        1 +
        Math.sin(a * lobes + seed) * amp +
        Math.cos(a * (lobes + 2) - seed * 0.7) * (amp * 0.45);
      pts.push({
        x: toX(cx + Math.cos(a) * rx * wave),
        y: toY(cz + Math.sin(a) * rz * wave),
      });
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo((pts[0].x + pts[pts.length - 1].x) / 2, (pts[0].y + pts[pts.length - 1].y) / 2);
    for (let i = 0; i < pts.length; i += 1) {
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
    }
    ctx.closePath();
    ctx.fill();
  }

  function draw(snapshot) {
    ctx.clearRect(0, 0, w, h);

    // Bakgrunnsvann
    ctx.fillStyle = '#5aaad1';
    ctx.fillRect(0, 0, w, h);

    // Organiske landmasser og øyer med myke kystlinjer!
    const zoneBlobs = {
      home: { cx: 0, cz: -0.9, rx: 13.8, rz: 14.2, seed: 0.8, lobes: 3, amp: 0.08, sand: '#e6d29f' },
      village: { cx: 38, cz: 1.0, rx: 32.8, rz: 26.2, seed: 1.9, lobes: 4, amp: 0.08, sand: '#e2ce9a' },
      forest: { cx: -19.2, cz: 0.5, rx: 11.4, rz: 12.4, seed: 3.1, lobes: 3, amp: 0.11, sand: '#bda87c' },
      island: { cx: 94.0, cz: 0, rx: 19.2, rz: 14.8, seed: 2.3, lobes: 4, amp: 0.11, sand: '#ecd086' },
    };

    for (const zone of ZONES) {
      const unlocked =
        zone.id === 'island'
          ? Boolean(snapshot.islandUnlocked)
          : isZoneUnlocked(zone.id, snapshot.cabinLevel);
      const b = zoneBlobs[zone.id];
      const cx = toX((zone.bounds.minX + zone.bounds.maxX) / 2);
      const cy = toY((zone.bounds.minZ + zone.bounds.maxZ) / 2);
      const isWinter = Boolean(snapshot.season && snapshot.season.snow);
      const mainlandFill =
        zone.id === 'home'
          ? isWinter ? '#eef5fc' : zone.mapColor
          : zone.id === 'village'
            ? isWinter ? '#e4eef7' : zone.mapColor
            : zone.id === 'forest'
              ? isWinter ? '#d5e8ed' : zone.mapColor
              : zone.mapColor; // Gulløya er ALLTID varm tropisk sand!

      if (zone.id === 'island') {
        drawOrganicZone(b.cx, b.cz, b.rx + 4.4, b.rz + 3.8, b.seed, b.lobes, 0.13, '#36c7d9');
      }
      drawOrganicZone(b.cx, b.cz, b.rx + 1.25, b.rz + 1.15, b.seed + 0.25, b.lobes, b.amp, unlocked ? (zone.id === 'island' ? b.sand : isWinter ? '#d6e3ef' : b.sand) : '#a9a28d');
      drawOrganicZone(
        b.cx,
        b.cz,
        b.rx,
        b.rz,
        b.seed,
        b.lobes,
        b.amp,
        unlocked ? mainlandFill : zone.id === 'island' ? '#c8bfa4' : '#8e9996'
      );
      if (zone.id === 'island' && unlocked) {
        drawOrganicZone(94.5, 0, 12.8, 8.8, 1.4, 3, 0.12, '#6bc45b');
      }

      // Bekken i Krystallskogen
      if (zone.id === 'forest') {
        ctx.fillStyle = unlocked ? '#52b6e6' : '#6c8591';
        ctx.fillRect(toX(-14.6), toY(zone.bounds.minZ), scaleW(2.2), scaleH(zone.bounds.maxZ - zone.bounds.minZ));
      }

      if (!unlocked) {
        drawOrganicZone(b.cx, b.cz, b.rx, b.rz, b.seed, b.lobes, b.amp, 'rgba(30, 40, 38, 0.35)');
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          zone.id === 'island' ? 'Gulløya · lvl 8' : `Låst · lvl ${zone.requiredCabinLevel}`,
          cx,
          cy
        );
      }
    }

    // Stiplet ferjerute over havet mellom fastlandet og Gulløya!
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(FERRY_MAINLAND.x), toY(FERRY_MAINLAND.z));
    ctx.lineTo(toX(FERRY_ISLAND.x), toY(FERRY_ISLAND.z));
    ctx.stroke();
    ctx.restore();

    // Ferjekaier (hvit/blå sirkel med ⛴ / F-badge)
    for (const dock of [FERRY_MAINLAND, FERRY_ISLAND]) {
      const dx = toX(dock.x);
      const dy = toY(dock.z);
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚓', dx, dy + 0.5);
    }

    // Veier og gater med tydelige fortauskanter
    for (const road of ROADS) {
      const rx = toX(road.x - road.width / 2);
      const ry = toY(road.z - road.depth / 2);
      const rw = scaleW(road.width);
      const rh = scaleH(road.depth);

      if (road.style === 'cobble') {
        ctx.fillStyle = '#ece6d9';
        ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
        ctx.fillStyle = '#7f858c';
        ctx.fillRect(rx, ry, rw, rh);
      } else {
        ctx.fillStyle = road.style === 'stone' ? '#ded8ca' : '#d8ba8a';
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    // Spillerens egen posisjon (brukes også til stiplet veivisningslinje mot mål)
    const px = toX(snapshot.playerX);
    const py = toY(snapshot.playerZ);
    const npcStatuses = snapshot.npcStatuses || {};
    const targetPortalDistrictId = snapshot.targetPortalDistrictId || null;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);

    // Stiplet gullinje til aktiv loot-portal når et oppdrag krever en gjenstand!
    if (targetPortalDistrictId) {
      const targetPortal = LOOT_PORTALS.find((p) => p.districtId === targetPortalDistrictId);
      if (targetPortal) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 94, 229, ${0.7 + pulse * 0.3})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(toX(targetPortal.x), toY(targetPortal.z));
        ctx.stroke();
        ctx.restore();
      }
    }

    // Fysiske loot-portaler i hver bydel (alltid synlige, med ekstra puls når mål!)
    for (const portal of LOOT_PORTALS) {
      const unlocked =
        portal.zoneId === 'island'
          ? Boolean(snapshot.islandUnlocked)
          : isZoneUnlocked(portal.zoneId, snapshot.cabinLevel);
      const lx = toX(portal.x);
      const ly = toY(portal.z);
      const isTarget = portal.districtId === targetPortalDistrictId;

      if (isTarget) {
        ctx.fillStyle = `rgba(255, 94, 229, ${0.28 + pulse * 0.32})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 12 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = unlocked ? portal.mapColor : '#7a8380';
      ctx.strokeStyle = isTarget ? '#ffe066' : '#ffffff';
      ctx.lineWidth = isTarget ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(lx, ly, isTarget ? 8.8 : 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', lx, ly + 0.5);

      if (isTarget) {
        ctx.fillStyle = 'rgba(30, 18, 42, 0.88)';
        ctx.fillRect(lx - 26, ly - 25, 52, 13);
        ctx.fillStyle = '#ffe066';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.fillText(portal.shortName, lx, ly - 18.5);
      }
    }

    // Fysisk portal til 3D-vannsklien (blå sirkel med S)
    {
      const unlockedS = isZoneUnlocked(SLIDE_PORTAL.zoneId, snapshot.cabinLevel);
      const sx = toX(SLIDE_PORTAL.x);
      const sy = toY(SLIDE_PORTAL.z);
      ctx.fillStyle = unlockedS ? SLIDE_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', sx, sy + 0.5);
    }

    // Fysisk portal til Kanon 3D (oransje-rød sirkel med 💣)
    {
      const unlockedC = isZoneUnlocked(CANNON_PORTAL.zoneId, snapshot.cabinLevel);
      const cx = toX(CANNON_PORTAL.x);
      const cy = toY(CANNON_PORTAL.z);
      ctx.fillStyle = unlockedC ? CANNON_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💣', cx, cy + 0.5);
    }

    // Fysisk portal til Gokart 3D (rød sirkel med 🏎️)
    {
      const unlockedG = isZoneUnlocked(GOKART_PORTAL.zoneId, snapshot.cabinLevel);
      const gx = toX(GOKART_PORTAL.x);
      const gy = toY(GOKART_PORTAL.z);
      ctx.fillStyle = unlockedG ? GOKART_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏎️', gx, gy + 0.5);
    }

    // Fysisk portal til Escape Room (lilla sirkel med 🔐)
    {
      const unlockedE = isZoneUnlocked(ESCAPE_PORTAL.zoneId, snapshot.cabinLevel);
      const ex = toX(ESCAPE_PORTAL.x);
      const ey = toY(ESCAPE_PORTAL.z);
      ctx.fillStyle = unlockedE ? ESCAPE_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#ddd6fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔐', ex, ey + 0.5);
    }

    // Fysisk portal til Jungel-skattejakt på Gulløya (smaragdgrønn sirkel med 🌴)
    {
      const jx = toX(JUNGLE_PORTAL.x);
      const jy = toY(JUNGLE_PORTAL.z);
      ctx.fillStyle = snapshot.islandUnlocked ? JUNGLE_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(jx, jy, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🌴', jx, jy + 0.5);
    }

    // Fysisk portal til Bomberman 3D (gyllen/oransje sirkel med 💥)
    {
      const unlockedB = isZoneUnlocked(BOMBER_PORTAL.zoneId, snapshot.cabinLevel);
      const bx = toX(BOMBER_PORTAL.x);
      const by = toY(BOMBER_PORTAL.z);
      ctx.fillStyle = unlockedB ? BOMBER_PORTAL.mapColor : '#7a8380';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💥', bx, by + 0.5);
    }

    // Hus, rådhus (R), parkdam, fontene og Byttemarked (M) i Landsbyen
    if (isZoneUnlocked('village', snapshot.cabinLevel)) {
      ctx.fillStyle = '#a35b40';
      for (const house of VILLAGE_HOUSES) {
        const hw = house.size === 'large' ? 12 : 9;
        const hh = house.size === 'large' ? 10 : 8;
        ctx.fillRect(toX(house.x) - hw / 2, toY(house.z) - hh / 2, hw, hh);
      }

      // Parkdam i Byparken
      ctx.fillStyle = '#52b6e6';
      ctx.beginPath();
      ctx.arc(toX(PARK_POND.x), toY(PARK_POND.z), 10, 0, Math.PI * 2);
      ctx.fill();

      // Fontenen på torget
      ctx.fillStyle = '#5bb8e8';
      ctx.beginPath();
      ctx.arc(toX(FOUNTAIN_POS.x), toY(FOUNTAIN_POS.z), 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Rådhuset (blå firkant med R)
      const rx = toX(TOWN_HALL.x);
      const ry = toY(TOWN_HALL.z);
      ctx.fillStyle = '#3b638f';
      ctx.fillRect(rx - 10, ry - 8, 20, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('R', rx, ry + 0.5);

      // Byttehandler (tydelig grønn sirkel med ⇄)
      const mx = toX(MARKET_SPOT.x);
      const my = toY(MARKET_SPOT.z);
      ctx.fillStyle = '#2f7d4d';
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('⇄', mx, my + 0.5);

      // Kjøpesenteret (lilla sirkel med 🛍)
      const ux = toX(GEAR_SHOP_SPOT.x);
      const uy = toY(GEAR_SHOP_SPOT.z);
      ctx.fillStyle = '#7c3aed';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ux, uy, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('🛍', ux, uy + 0.5);

      // Kasinoet (gyllen/rød sirkel med K)
      const kx = toX(CASINO_SPOT.x);
      const ky = toY(CASINO_SPOT.z);
      ctx.fillStyle = '#9e1c47';
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(kx, ky, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('K', kx, ky + 0.5);

      // Spillhallen (blå/lilla sirkel med G for Games)
      const gx = toX(ARCADE_SPOT.x);
      const gy = toY(ARCADE_SPOT.z);
      ctx.fillStyle = '#4338ca';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(gx, gy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('G', gx, gy + 0.5);

      // Fiskeplassen ved parkdammen (blå sirkel med F)
      const fx = toX(FISHING_SPOT.x);
      const fy = toY(FISHING_SPOT.z);
      ctx.fillStyle = '#1f7ab8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('F', fx, fy + 0.5);

      // Stiplet gullinje til NPC når du skal levere inn et oppdrag!
      for (const npc of TOWN_NPCS) {
        if (npcStatuses[npc.id] !== 'ready') continue;
        const nx = toX(npc.x);
        const ny = toY(npc.z);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.65 + pulse * 0.35})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.restore();
      }

      // Personer i byen med tydelig oppdragsstatus
      for (const npc of TOWN_NPCS) {
        const nx = toX(npc.x);
        const ny = toY(npc.z);
        const status = npcStatuses[npc.id] || 'available';

        if (status === 'ready') {
          // Pulserende grønn/gull sirkel + "?" når gjenstanden er klar til levering
          ctx.fillStyle = `rgba(46, 204, 113, ${0.28 + pulse * 0.34})`;
          ctx.beginPath();
          ctx.arc(nx, ny, 11 + pulse * 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#22a055';
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', nx, ny + 0.5);

          // Lite navneskilt over NPC-en
          const shortName = npc.name.split(' ').pop();
          ctx.fillStyle = 'rgba(20, 48, 30, 0.86)';
          ctx.fillRect(nx - 20, ny - 25, 40, 13);
          ctx.fillStyle = '#ffe066';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.fillText(shortName, nx, ny - 18.5);
        } else if (status === 'active') {
          // Aktivt oppdrag: tydelig rosa/gull ring rundt oppdragsgiveren
          ctx.strokeStyle = `rgba(255, 94, 229, ${0.55 + pulse * 0.45})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(nx, ny, 8.5 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#f2b705';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#1f2d24';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('…', nx, ny);
        } else {
          ctx.fillStyle = '#f2b705';
          ctx.strokeStyle = '#1f2d24';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(nx, ny, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#1f2d24';
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', nx, ny + 0.5);
        }
      }
    }

    // Porter (rød når stengt, grønn når åpen)
    for (const gate of GATES) {
      const open = snapshot.cabinLevel >= gate.requiredCabinLevel;
      ctx.fillStyle = open ? '#3aa856' : '#d9534f';
      ctx.fillRect(toX(gate.x) - 3, toY(gate.z) - 8, 6, 16);
    }

    // Spillerens egen eiendom / tomt (stiplet gul ramme)
    const propX = toX(PLAYER_PROPERTY.minX);
    const propY = toY(PLAYER_PROPERTY.minZ);
    const propW = scaleW(PLAYER_PROPERTY.maxX - PLAYER_PROPERTY.minX);
    const propH = scaleH(PLAYER_PROPERTY.maxZ - PLAYER_PROPERTY.minZ);

    ctx.save();
    ctx.fillStyle = snapshot.isOnProperty
      ? 'rgba(255, 224, 102, 0.34)'
      : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(propX, propY, propW, propH);
    ctx.strokeStyle = snapshot.isOnProperty ? '#ffd54f' : '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(propX, propY, propW, propH);
    ctx.restore();

    ctx.fillStyle = '#1f2d24';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Hjem', propX + propW / 2, propY + propH + 3);

    // Boligen på eiendommen
    ctx.fillStyle = '#6f4b2f';
    ctx.fillRect(toX(0) - 5, toY(-4.6) - 5, 10, 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toX(0) - 5, toY(-4.6) - 5, 10, 10);

    // Skjulte skattekister i åpne soner
    for (const chest of snapshot.surprises) {
      const chestOpen =
        chest.zoneId === 'island'
          ? Boolean(snapshot.islandUnlocked)
          : isZoneUnlocked(chest.zoneId, snapshot.cabinLevel);
      if (!chestOpen) continue;
      ctx.fillStyle = '#ffd54f';
      ctx.strokeStyle = '#704400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(toX(chest.x), toY(chest.z), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Andre spillere (vis navn på kartet i byen, og vis lite merke ved portalen når de looter!)
    if (Array.isArray(snapshot.remotePlayers)) {
      for (const rp of snapshot.remotePlayers) {
        if (rp.isOnProperty) continue;
        const shortName = String(rp.displayName || 'Spiller').slice(0, 10);

        if (rp.inMinigame) {
          const portal =
            rp.realm === 'loot' && rp.districtId
              ? LOOT_PORTALS.find((p) => p.districtId === rp.districtId)
              : null;
          if (!portal) continue;
          const lx = toX(portal.x);
          const ly = toY(portal.z) + 12;
          ctx.fillStyle = 'rgba(14, 116, 144, 0.9)';
          ctx.fillRect(lx - 24, ly - 6, 48, 12);
          ctx.fillStyle = '#e0f7ff';
          ctx.font = 'bold 8px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`🗺 ${shortName}`, lx, ly + 0.5);
          continue;
        }

        const rpx = toX(rp.x);
        const rpy = toY(rp.z);
        ctx.fillStyle = '#06b6d4';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rpx, rpy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Lite navneskilt over spillerprikken
        ctx.fillStyle = 'rgba(12, 42, 54, 0.8)';
        ctx.fillRect(rpx - 20, rpy - 17, 40, 11);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortName, rpx, rpy - 11.5);
      }
    }

    // Spilleren (hvit kant og blå prikk)
    ctx.fillStyle = '#2563eb';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  return { draw };
}
