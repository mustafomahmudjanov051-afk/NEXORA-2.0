// ============================================================
// REXONA 3D — Procedural PBR Textures & Signage Generator
// ============================================================
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureTexture(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTexturePack() {
  const asphalt = createAsphaltTexture();
  const sidewalk = createSidewalkTexture();
  const grass = createGrassTexture();
  const concrete = createConcreteTexture();
  const skyscraperMaps = [
    createBuildingFacade('#1c2d42', '#8fd3ff', '#162436', 8, 18, 0.42),
    createBuildingFacade('#24303d', '#ffdca8', '#17202b', 6, 14, 0.48),
    createBuildingFacade('#172330', '#a5f3fc', '#0d1520', 10, 22, 0.36),
    createBuildingFacade('#2c333d', '#fde68a', '#1d2229', 5, 12, 0.45),
  ];
  const burjGlass = createBurjTexture();
  const parkingLot = createParkingTexture();
  const villaWall = createStuccoTexture('#ebe4d6');
  const houseWall = createStuccoTexture('#d8cec0');
  const waterNormal = createWaterBumpTexture();
  const dashboard = createDashboardTexture();

  return {
    asphalt,
    sidewalk,
    grass,
    concrete,
    skyscraperMaps,
    burjGlass,
    parkingLot,
    villaWall,
    houseWall,
    waterNormal,
    dashboard,
  };
}

function createAsphaltTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#242930';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral grain
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear bands
  ctx.fillStyle = 'rgba(10,12,16,0.22)';
  ctx.fillRect(90, 0, 70, 512);
  ctx.fillRect(350, 0, 70, 512);

  // Roughness map (puddle patches for wet road reflections)
  const rc = makeCanvas(512, 512);
  const rctx = rc.getContext('2d');
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const rad = 18 + Math.random() * 64;
    const g = rctx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, 'rgba(35,35,35,0.55)');
    g.addColorStop(1, 'rgba(200,200,200,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(x, y, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  return {
    map: configureTexture(c, 1, 1, true),
    roughnessMap: configureTexture(rc, 1, 1, false),
  };
}

function createSidewalkTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b929a';
  ctx.fillRect(0, 0, 256, 256);

  // Paving tile grid
  ctx.strokeStyle = '#6c737a';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 122 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  return configureTexture(c, 4, 4, true);
}

function createGrassTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2d5a34';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 75 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${35 + Math.floor(Math.random() * 18)}, ${g}, ${38 + Math.floor(Math.random() * 16)})`;
    ctx.fillRect(x, y, 2, 4);
  }
  return configureTexture(c, 6, 6, true);
}

function createConcreteTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a8aeb6';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 148 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  ctx.strokeStyle = 'rgba(80,86,94,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 126);
  ctx.strokeRect(1, 128, 254, 126);
  return configureTexture(c, 2, 2, true);
}

function createStuccoTexture(baseHex) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return configureTexture(c, 1, 1, true);
}

function createBuildingFacade(wallHex, litHex, darkWinHex, cols, rows, litProb) {
  const w = 512;
  const h = 512;
  const diffuse = makeCanvas(w, h);
  const dctx = diffuse.getContext('2d');
  const emissive = makeCanvas(w, h);
  const ectx = emissive.getContext('2d');

  dctx.fillStyle = wallHex;
  dctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const padX = 8;
  const padY = 6;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal mullion slab line
    dctx.fillStyle = 'rgba(255,255,255,0.06)';
    dctx.fillRect(0, r * cellH, w, 2);

    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      const lit = Math.random() < litProb;
      // Daylight glass reflection gradient
      const grad = dctx.createLinearGradient(wx, wy, wx, wy + wh);
      grad.addColorStop(0, lit ? '#5b82a6' : '#35506d');
      grad.addColorStop(1, darkWinHex);
      dctx.fillStyle = grad;
      dctx.fillRect(wx, wy, ww, wh);

      if (lit) {
        const bright = 0.55 + Math.random() * 0.45;
        ectx.globalAlpha = bright;
        ectx.fillStyle = Math.random() < 0.72 ? litHex : '#ffffff';
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        ectx.globalAlpha = 1;
      }
    }
  }

  return {
    map: configureTexture(diffuse, 1, 1, true),
    emissiveMap: configureTexture(emissive, 1, 1, true),
  };
}

function createBurjTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const em = makeCanvas(512, 512);
  const ectx = em.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#6ba6d6');
  bg.addColorStop(0.5, '#3b6f9e');
  bg.addColorStop(1, '#1e4266');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  // Horizontal aluminum mullions
  ctx.fillStyle = 'rgba(225,240,255,0.45)';
  for (let y = 0; y < 512; y += 14) {
    ctx.fillRect(0, y, 512, 2);
    if (Math.random() < 0.16) {
      ectx.fillStyle = 'rgba(180,225,255,0.55)';
      ectx.fillRect(0, y + 3, 512, 7);
    }
  }
  // Vertical reflective glass fins
  ctx.fillStyle = 'rgba(210,235,255,0.32)';
  for (let x = 0; x < 512; x += 24) {
    ctx.fillRect(x, 0, 3, 512);
  }
  // Sparkling night LED bands (Burj light show feel)
  for (let y = 20; y < 512; y += 64) {
    ectx.fillStyle = 'rgba(120,210,255,0.65)';
    ectx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 65; i++) {
    ectx.fillStyle = 'rgba(255,245,215,0.75)';
    ectx.fillRect(Math.floor(Math.random() * 21) * 24 + 4, Math.floor(Math.random() * 36) * 14 + 3, 18, 9);
  }

  return {
    map: configureTexture(c, 1, 2, true),
    emissiveMap: configureTexture(em, 1, 2, true),
  };
}

function createParkingTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a3038';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 36 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 4;
  for (let x = 32; x <= 480; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 30); ctx.lineTo(x, 190); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 322); ctx.lineTo(x, 482); ctx.stroke();
  }
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
  return configureTexture(c, 1, 1, true);
}

function createWaterBumpTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 10 + Math.random() * 34;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(200,220,255,0.22)' : 'rgba(40,60,120,0.22)';
    ctx.fillRect(x, y, w, 2);
  }
  return configureTexture(c, 8, 3, false);
}

function createDashboardTexture() {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d14';
  ctx.fillRect(0, 0, 512, 160);

  // Subtle glow rings for digital cluster
  const drawDial = (cx, label) => {
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, 85, 52, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, 85, 52, Math.PI * 1.9, Math.PI * 2.25); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, 118);
  };
  drawDial(130, 'RPM x1000');
  drawDial(382, 'KM/H');

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('REXONA', 256, 76);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px Arial';
  ctx.fillText('DRIVE MODE', 256, 98);

  return configureTexture(c, 1, 1, true);
}

export function createSignTexture(title, subtitle = '', bg = '#0b1626', accent = '#38bdf8', width = 512, height = 128) {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.floor(height * (subtitle ? 0.36 : 0.44))}px system-ui, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? height * 0.40 : height * 0.52);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.floor(height * 0.2)}px system-ui, Arial, sans-serif`;
    ctx.fillText(subtitle, width / 2, height * 0.74);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLicensePlateTexture(text = 'REX 001') {
  const c = makeCanvas(256, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(4, 4, 28, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Arial';
  ctx.fillText('RX', 9, 40);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 142, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
