// ============================================================
// REXONA 3D — Detailed Vehicles, Interiors, GLB Loader & Physics
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createLicensePlateTexture } from './textures.js';
import { getGroundHeight, WORLD_BOUNDS, CANAL, isOnBridge } from './config.js';

const gltfLoader = new GLTFLoader();

export function createCarObject(spec, textures, options = {}) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Pitches & rolls with suspension
  root.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: options.color ?? spec.color,
    metalness: spec.category === 'City Sedan' || spec.category === 'Compact Sedan' ? 0.58 : 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.45,
    roughness: 0.42,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x16191e,
    metalness: 0.3,
    roughness: 0.48,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.14,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.85,
    roughness: 0.25,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f30,
    metalness: 0.25,
    roughness: 0.06,
    transparent: true,
    opacity: 0.46,
    clearcoat: 1.0,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x14161a,
    roughness: 0.88,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: spec.style === 'veneno' ? 0x1e242c : 0xd5dce4,
    metalness: 0.9,
    roughness: 0.18,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: spec.caliperColor,
    metalness: 0.4,
    roughness: 0.35,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1b1f27,
    roughness: 0.82,
    metalness: 0.05,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xcbeeff,
    emissiveIntensity: 1.8,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e2d,
    emissiveIntensity: 0.55,
  });

  const reverseMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
  });

  // Procedural visual body container (swapped out cleanly if a real GLB loads)
  const proceduralGroup = new THREE.Group();
  bodyGroup.add(proceduralGroup);

  const w = spec.width;
  const h = spec.height;
  const l = spec.length;
  const r = spec.wheelRadius;
  const ry = spec.rideHeight;
  const halfL = l / 2;
  const halfW = w / 2;

  const isSupercar = spec.style === 'veneno' || spec.style === 'ferrari' || spec.style === 'porsche911';
  const isSedan = spec.style === 'bmwm5' || spec.style === 'amg' || spec.style === 'cobalt' || spec.style === 'gentra' || spec.style === 'nexia3';

  const addPart = (geo, mat, x, y, z, rx = 0, ryRot = 0, rz = 0, target = proceduralGroup) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ryRot, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    target.add(m);
    return m;
  };

  // --- Lower chassis / floorpan ---
  const baseH = isSupercar ? 0.40 : 0.48;
  const baseY = ry + r * 0.55 + baseH / 2 - 0.05;
  addPart(new THREE.BoxGeometry(w * 0.96, baseH, l * 0.94), paintMat, 0, baseY, 0);

  // Side skirts
  for (const s of [-1, 1]) {
    addPart(new THREE.BoxGeometry(0.14, 0.14, l * 0.62), carbonMat, s * (halfW - 0.04), ry + 0.12, 0);
  }

  // Sculpted front hood & fenders (tracked separately for subtle damage pop!)
  const hoodH = isSupercar ? 0.24 : 0.28;
  const hoodLen = isSupercar ? l * 0.36 : l * 0.32;
  const hoodMesh = addPart(
    new THREE.BoxGeometry(w * 0.88, hoodH, hoodLen),
    paintMat,
    0,
    baseY + baseH * 0.42,
    halfL - hoodLen * 0.58,
    isSupercar ? 0.12 : 0.05
  );

  // Rear deck / trunk
  const trunkLen = isSupercar ? l * 0.28 : l * 0.24;
  addPart(
    new THREE.BoxGeometry(w * 0.90, isSupercar ? 0.28 : 0.26, trunkLen),
    paintMat,
    0,
    baseY + baseH * 0.46,
    -halfL + trunkLen * 0.54,
    isSupercar ? -0.04 : 0.0
  );

  // Sculpted front & rear bumpers
  const frontBumper = addPart(new THREE.BoxGeometry(w * 0.98, 0.28, 0.34), paintMat, 0, ry + 0.22, halfL - 0.14);
  addPart(new THREE.BoxGeometry(w * 0.98, 0.30, 0.34), paintMat, 0, ry + 0.24, -halfL + 0.14);
  // Lower rear diffuser
  addPart(new THREE.BoxGeometry(w * 0.78, 0.18, 0.26), carbonMat, 0, ry + 0.14, -halfL + 0.08);

  // --- Cabin / Greenhouse ---
  const cabinZ = spec.style === 'porsche911' ? -0.18 : spec.style === 'veneno' || spec.style === 'ferrari' ? -0.05 : -0.16;
  const cabinW = w * (isSupercar ? 0.82 : 0.86);
  const cabinL = isSupercar ? l * 0.42 : l * 0.48;
  const cabinH = h - (baseY + baseH / 2);
  const roofY = h - 0.05;

  // Windshield frame (tinted glass)
  addPart(
    new THREE.BoxGeometry(cabinW * 0.96, cabinH * 0.92, cabinL * 0.96),
    glassMat,
    0,
    baseY + baseH / 2 + cabinH * 0.44,
    cabinZ
  );

  // Sloped front windshield glass pane
  addPart(
    new THREE.PlaneGeometry(cabinW * 0.92, Math.hypot(cabinH * 0.95, 0.7)),
    glassMat,
    0,
    baseY + baseH / 2 + cabinH * 0.48,
    cabinZ + cabinL * 0.56,
    -Math.PI * 0.32
  );

  // Solid roof panel
  addPart(
    new THREE.BoxGeometry(cabinW * 0.92, 0.10, cabinL * 0.72),
    spec.style === 'veneno' || spec.style === 'bmwm5' ? carbonMat : paintMat,
    0,
    roofY,
    cabinZ - 0.04
  );

  // Sleek A/C-pillars
  for (const s of [-1, 1]) {
    addPart(new THREE.BoxGeometry(0.08, cabinH, 0.09), accentMat, s * (cabinW * 0.47), baseY + baseH / 2 + cabinH * 0.48, cabinZ + cabinL * 0.44, -0.35);
    addPart(new THREE.BoxGeometry(0.11, cabinH, 0.18), paintMat, s * (cabinW * 0.47), baseY + baseH / 2 + cabinH * 0.46, cabinZ - cabinL * 0.44, 0.32);
    // Wing mirrors
    addPart(new THREE.BoxGeometry(0.24, 0.11, 0.16), paintMat, s * (halfW + 0.08), baseY + baseH * 0.75, cabinZ + cabinL * 0.40);
  }

  // --- Signature Model-Specific Styling ---
  if (spec.style === 'veneno') {
    // Extreme front splitter & dive planes
    addPart(new THREE.BoxGeometry(w + 0.16, 0.07, 0.62), carbonMat, 0, ry + 0.05, halfL - 0.06);
    // Towering GT Rear Wing + Shark Fin Dorsal Spine
    addPart(new THREE.BoxGeometry(w * 0.98, 0.07, 0.44), carbonMat, 0, roofY + 0.08, -halfL + 0.14);
    for (const s of [-1, 1]) {
      addPart(new THREE.BoxGeometry(0.07, 0.42, 0.34), carbonMat, s * (w * 0.34), roofY - 0.12, -halfL + 0.22);
      // Huge endplates
      addPart(new THREE.BoxGeometry(0.05, 0.28, 0.50), paintMat, s * (w * 0.49), roofY + 0.06, -halfL + 0.14);
    }
    // Central dorsal shark fin
    addPart(new THREE.BoxGeometry(0.06, 0.32, 1.05), carbonMat, 0, roofY - 0.02, -0.92);
    // Aggressive Y-shaped headlights
    for (const s of [-1, 1]) {
      addPart(new THREE.BoxGeometry(0.46, 0.07, 0.22), headlightMat, s * (w * 0.34), baseY + 0.16, halfL - 0.24, 0.1, s * 0.25);
      addPart(new THREE.BoxGeometry(0.07, 0.22, 0.12), headlightMat, s * (w * 0.42), baseY + 0.24, halfL - 0.40, 0.25);
      // Side vents
      addPart(new THREE.BoxGeometry(0.14, 0.28, 0.72), carbonMat, s * (halfW - 0.03), baseY + 0.1, -0.35);
    }
    // Quad central exhausts
    for (const ox of [-0.26, -0.09, 0.09, 0.26]) {
      addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12), chromeMat, ox, ry + 0.24, -halfL - 0.02, Math.PI / 2);
    }
  } else if (spec.style === 'porsche911') {
    // Signature round protruding dual LED headlights
    for (const s of [-1, 1]) {
      addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 18), headlightMat, s * (w * 0.36), baseY + 0.26, halfL - 0.28, Math.PI / 2 + 0.22);
      // Sculpted rounded front fender bulge
      addPart(new THREE.BoxGeometry(0.36, 0.22, 1.1), paintMat, s * (w * 0.36), baseY + 0.22, halfL - 0.72);
    }
    // Full-width iconic Porsche rear LED light bar
    addPart(new THREE.BoxGeometry(w * 0.88, 0.09, 0.08), taillightMat, 0, baseY + 0.26, -halfL + 0.02);
    // Subtle ducktail active spoiler
    addPart(new THREE.BoxGeometry(w * 0.76, 0.08, 0.32), paintMat, 0, baseY + 0.44, -halfL + 0.24, -0.25);
    // Twin oval chrome exhausts
    for (const ox of [-0.42, 0.42]) {
      addPart(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 14), chromeMat, ox, ry + 0.18, -halfL - 0.02, Math.PI / 2);
    }
  } else if (spec.style === 'ferrari') {
    // Glass engine cover revealing red Ferrari V8 intake!
    addPart(new THREE.BoxGeometry(w * 0.46, 0.16, 0.88), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 }), 0, baseY + 0.32, -0.95);
    addPart(new THREE.BoxGeometry(w * 0.56, 0.06, 0.96), glassMat, 0, baseY + 0.42, -0.95);
    // Front black splitter + sleek horizontal LEDs
    addPart(new THREE.BoxGeometry(w * 0.96, 0.08, 0.32), carbonMat, 0, ry + 0.08, halfL - 0.08);
    for (const s of [-1, 1]) {
      addPart(new THREE.BoxGeometry(0.42, 0.08, 0.16), headlightMat, s * (w * 0.33), baseY + 0.18, halfL - 0.18);
      // Iconic twin round rear taillights
      addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), taillightMat, s * 0.68, baseY + 0.24, -halfL + 0.01, Math.PI / 2);
      addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16), taillightMat, s * 0.44, baseY + 0.24, -halfL + 0.01, Math.PI / 2);
    }
    // Dual exhaust pipes
    for (const ox of [-0.36, 0.36]) {
      addPart(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 16), chromeMat, ox, ry + 0.22, -halfL - 0.02, Math.PI / 2);
    }
  } else if (spec.style === 'bmwm5') {
    // Iconic twin BMW kidney grilles
    for (const s of [-1, 1]) {
      addPart(new THREE.BoxGeometry(0.32, 0.28, 0.09), carbonMat, s * 0.20, baseY + 0.04, halfL + 0.01);
      addPart(new THREE.BoxGeometry(0.35, 0.31, 0.06), chromeMat, s * 0.20, baseY + 0.04, halfL - 0.01);
      // Laser LED angel-eye headlights
      addPart(new THREE.BoxGeometry(0.48, 0.11, 0.10), headlightMat, s * 0.65, baseY + 0.14, halfL - 0.02);
      // L-shaped rear M taillights
      addPart(new THREE.BoxGeometry(0.54, 0.13, 0.08), taillightMat, s * 0.64, baseY + 0.22, -halfL + 0.02);
      // Quad M exhaust tips
      addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), chromeMat, s * 0.56, ry + 0.16, -halfL - 0.02, Math.PI / 2);
      addPart(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), chromeMat, s * 0.72, ry + 0.16, -halfL - 0.02, Math.PI / 2);
    }
    // Subtle M carbon lip spoiler
    addPart(new THREE.BoxGeometry(w * 0.76, 0.07, 0.18), carbonMat, 0, baseY + 0.44, -halfL + 0.12);
  } else if (spec.style === 'amg') {
    // Wide Panamericana grille with vertical chrome slats
    addPart(new THREE.BoxGeometry(0.92, 0.30, 0.08), carbonMat, 0, baseY + 0.03, halfL + 0.01);
    for (let sx = -0.36; sx <= 0.36; sx += 0.12) {
      addPart(new THREE.BoxGeometry(0.025, 0.26, 0.10), chromeMat, sx, baseY + 0.03, halfL + 0.02);
    }
    // Iconic Mercedes round star badge
    addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), chromeMat, 0, baseY + 0.03, halfL + 0.05, Math.PI / 2);
    for (const s of [-1, 1]) {
      addPart(new THREE.BoxGeometry(0.46, 0.10, 0.10), headlightMat, s * 0.70, baseY + 0.16, halfL - 0.04);
      addPart(new THREE.BoxGeometry(0.56, 0.10, 0.08), taillightMat, s * 0.62, baseY + 0.24, -halfL + 0.02);
      // Quad AMG trapezoidal exhausts
      addPart(new THREE.BoxGeometry(0.14, 0.09, 0.18), chromeMat, s * 0.56, ry + 0.16, -halfL - 0.02);
      addPart(new THREE.BoxGeometry(0.14, 0.09, 0.18), chromeMat, s * 0.74, ry + 0.16, -halfL - 0.02);
    }
    addPart(new THREE.BoxGeometry(w * 0.74, 0.06, 0.20), carbonMat, 0, baseY + 0.44, -halfL + 0.10);
  } else {
    // Chevrolet sedans (Cobalt / Gentra / Nexia 3) — unmistakable grilles & gold bowtie!
    const grilleW = spec.style === 'cobalt' ? 0.88 : spec.style === 'gentra' ? 0.78 : 0.84;
    addPart(new THREE.BoxGeometry(grilleW, 0.24, 0.08), carbonMat, 0, baseY + 0.05, halfL + 0.01);
    // Horizontal chrome bar
    addPart(new THREE.BoxGeometry(grilleW * 0.96, 0.05, 0.10), chromeMat, 0, baseY + 0.05, halfL + 0.02);
    // Iconic gold Chevrolet bowtie badge
    addPart(new THREE.BoxGeometry(0.20, 0.065, 0.08), goldMat, 0, baseY + 0.05, halfL + 0.05);
    addPart(new THREE.BoxGeometry(0.08, 0.095, 0.08), goldMat, 0, baseY + 0.05, halfL + 0.05);
    // Lower bumper intake
    addPart(new THREE.BoxGeometry(w * 0.58, 0.14, 0.08), carbonMat, 0, ry + 0.18, halfL + 0.01);

    for (const s of [-1, 1]) {
      const hY = spec.style === 'cobalt' ? baseY + 0.16 : baseY + 0.14;
      addPart(new THREE.BoxGeometry(0.42, 0.15, 0.12), headlightMat, s * (w * 0.34), hY, halfL - 0.02);
      addPart(new THREE.BoxGeometry(0.44, 0.17, 0.09), taillightMat, s * (w * 0.34), baseY + 0.22, -halfL + 0.02);
      // Reverse light inlay
      addPart(new THREE.BoxGeometry(0.16, 0.07, 0.10), reverseMat, s * (w * 0.24), baseY + 0.20, -halfL + 0.025);
    }
    // Single clean exhaust pipe
    addPart(new THREE.CylinderGeometry(0.045, 0.045, 0.18, 10), chromeMat, 0.45, ry + 0.14, -halfL - 0.02, Math.PI / 2);
  }

  // Front & Rear License Plates
  const plateTex = createLicensePlateTexture(options.plate || 'REX 001');
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  addPart(new THREE.PlaneGeometry(0.52, 0.14), plateMat, 0, ry + 0.20, halfL + 0.05);
  addPart(new THREE.PlaneGeometry(0.52, 0.14), plateMat, 0, ry + 0.22, -halfL - 0.04, 0, Math.PI);

  // --- Detailed Interior (Visible in First-Person Camera & through Glass!) ---
  const intFloorY = ry + 0.26;
  const dashZ = cabinZ + cabinL * 0.32;
  const seatZ = cabinZ - cabinL * 0.12;
  const driverX = w * 0.20; // Left-hand drive (facing +Z, +X is driver's left)

  // Dashboard shell
  addPart(new THREE.BoxGeometry(cabinW * 0.88, 0.32, 0.42), interiorMat, 0, baseY + 0.36, dashZ);
  // Glowing LCD Gauge Cluster
  const gaugeMat = new THREE.MeshBasicMaterial({ map: textures.dashboard });
  addPart(new THREE.PlaneGeometry(0.46, 0.14), gaugeMat, driverX, baseY + 0.44, dashZ - 0.22, 0, Math.PI);
  // Center infotainment screen
  addPart(new THREE.BoxGeometry(0.26, 0.16, 0.04), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), 0, baseY + 0.45, dashZ - 0.21);
  // Center console & gear shifter
  addPart(new THREE.BoxGeometry(0.24, 0.24, cabinL * 0.7), interiorMat, 0, intFloorY + 0.16, cabinZ);
  addPart(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8), chromeMat, 0, intFloorY + 0.34, cabinZ + 0.15);
  addPart(new THREE.SphereGeometry(0.04, 8, 8), accentMat, 0, intFloorY + 0.44, cabinZ + 0.15);

  // Driver & Passenger Contoured Seats + Headrests
  for (const sx of [driverX, -driverX]) {
    addPart(new THREE.BoxGeometry(0.44, 0.14, 0.48), interiorMat, sx, intFloorY + 0.14, seatZ);
    addPart(new THREE.BoxGeometry(0.42, 0.56, 0.14), interiorMat, sx, intFloorY + 0.46, seatZ - 0.20, -0.18);
    addPart(new THREE.BoxGeometry(0.22, 0.18, 0.12), interiorMat, sx, intFloorY + 0.80, seatZ - 0.26);
  }

  // Animated Steering Wheel Group (rotates live with steering input!)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(driverX, baseY + 0.42, dashZ - 0.36);
  steeringWheel.rotation.x = -0.35;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 22), accentMat);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), chromeMat);
  swHub.rotation.x = Math.PI / 2;
  const swSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.025), accentMat);
  const swTopMark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.03), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  swTopMark.position.y = 0.16;
  steeringWheel.add(swRim, swHub, swSpoke, swTopMark);
  proceduralGroup.add(steeringWheel);

  // --- 4 Animated Wheels (Steering Knuckles + Rolling Cylinders + Brake Calipers) ---
  const wheelPivots = [];
  const wheelRolls = [];
  const halfTrack = spec.trackWidth / 2;
  const halfWB = spec.wheelBase / 2;
  const tireW = isSupercar ? 0.30 : 0.24;

  const wheelPositions = [
    { x: -halfTrack, z: halfWB, front: true },
    { x:  halfTrack, z: halfWB, front: true },
    { x: -halfTrack, z: -halfWB, front: false },
    { x:  halfTrack, z: -halfWB, front: false },
  ];

  wheelPositions.forEach((wp) => {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, r, wp.z);
    root.add(pivot);

    // Non-rotating brake caliper
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.18, 0.12), caliperMat);
    cal.position.set(wp.x > 0 ? -0.04 : 0.04, r * 0.15, -r * 0.35);
    pivot.add(cal);

    // Rotating wheel assembly
    const roll = new THREE.Group();
    pivot.add(roll);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, tireW, 22), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    roll.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, tireW + 0.02, 16), rimMat);
    rim.rotation.z = Math.PI / 2;
    roll.add(rim);

    // 5 crisp rim spokes so rotation looks clearly real
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(tireW + 0.04, r * 1.16, 0.055), rimMat);
      sp.rotation.x = (k * Math.PI) / 5;
      roll.add(sp);
    }

    // Center lock nut
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, tireW + 0.05, 10), spec.style === 'veneno' ? caliperMat : chromeMat);
    hub.rotation.z = Math.PI / 2;
    roll.add(hub);

    wheelPivots.push({ pivot, front: wp.front });
    wheelRolls.push(roll);
  });

  // --- Headlight Volumetric Ground Cones & Real Optional Spotlights ---
  const lightCones = [];
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const s of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 16, 14, 1, true), beamMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(s * 0.62, ry + 0.42, halfL + 8.0);
    bodyGroup.add(cone);
    lightCones.push(cone);
  }

  let spotLight = null;
  if (options.isPlayer) {
    spotLight = new THREE.SpotLight(0xeef6ff, 0, 55, Math.PI * 0.24, 0.55, 1.4);
    spotLight.position.set(0, baseY + 0.25, halfL + 0.2);
    const target = new THREE.Object3D();
    target.position.set(0, 0, halfL + 22);
    bodyGroup.add(spotLight, target);
    spotLight.target = target;
  }

  // First-person eye anchor inside the cockpit (right behind steering wheel)
  const cockpitAnchor = new THREE.Vector3(driverX, intFloorY + 0.72, seatZ + 0.05);

  // Car Object API
  const car = {
    spec,
    root,
    bodyGroup,
    proceduralGroup,
    paintMat,
    headlightMat,
    taillightMat,
    reverseMat,
    steeringWheel,
    wheelPivots,
    wheelRolls,
    lightCones,
    spotLight,
    hoodMesh,
    frontBumper,
    cockpitAnchor,
    customGlbRoot: null,
    // Dynamic physics state
    pos: new THREE.Vector3(options.x ?? 0, 0, options.z ?? 62),
    heading: options.heading ?? 0,
    speed: 0,
    steer: 0,
    yawRate: 0,
    pitch: 0,
    roll: 0,
    gear: 1,
    rpmRatio: 0.12,
    slip: 0,
    health: 100,
    headlightsOn: false,
    setColor(hex) {
      paintMat.color.setHex(hex);
    },
    setHeadlights(on, allowSpot = true) {
      car.headlightsOn = on;
      headlightMat.emissiveIntensity = on ? 3.2 : 0.35;
      lightCones.forEach((c) => { c.visible = on; });
      if (spotLight) spotLight.intensity = on && allowSpot ? 12 : 0;
    },
    applyDamageVisual() {
      const dmg = 1 - car.health / 100;
      hoodMesh.rotation.x = (isSupercar ? 0.12 : 0.05) - dmg * 0.26;
      frontBumper.position.y = ry + 0.22 - dmg * 0.10;
      frontBumper.rotation.z = dmg * 0.07;
    },
    repair() {
      car.health = 100;
      car.applyDamageVisual();
    },
    syncTransform() {
      const gy = getGroundHeight(car.pos.x, car.pos.z);
      car.pos.y = gy;
      root.position.copy(car.pos);
      root.rotation.set(0, car.heading, 0);
      // Terrain slope estimation along car forward axis
      const fwdX = Math.sin(car.heading) * 1.8;
      const fwdZ = Math.cos(car.heading) * 1.8;
      const hFront = getGroundHeight(car.pos.x + fwdX, car.pos.z + fwdZ);
      const hBack = getGroundHeight(car.pos.x - fwdX, car.pos.z - fwdZ);
      const slopePitch = Math.atan2(hBack - hFront, 3.6);
      bodyGroup.rotation.x = slopePitch + car.pitch;
      bodyGroup.rotation.z = car.roll;
    },
  };

  car.syncTransform();
  car.setHeadlights(false, true);

  // Auto-load real GLB if explicitly configured in CAR_SPECS
  if (spec.glbUrl) {
    loadGlbIntoCar(car, spec.glbUrl).catch(() => {});
  }

  return car;
}

// Replace procedural body with a real GLTF/GLB 3D car model (auto-scaled & grounded)
export function loadGlbIntoCar(car, url) {
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        // Measure & normalize to match car spec length
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxHoriz = Math.max(size.x, size.z) || 1;
        const scale = car.spec.length / maxHoriz;
        model.scale.setScalar(scale);

        // Rotate if model's long axis is along X instead of Z
        if (size.x > size.z) {
          model.rotation.y = Math.PI / 2;
        }

        // Recompute bounds and sit flush on y = 0
        const box2 = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        box2.getCenter(center);
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box2.min.y;

        model.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            if (node.material) {
              node.material.envMapIntensity = 1.25;
            }
          }
        });

        // Remove previous custom GLB if any
        if (car.customGlbRoot) car.bodyGroup.remove(car.customGlbRoot);
        car.proceduralGroup.visible = false;
        car.wheelPivots.forEach((wp) => { wp.pivot.visible = false; });
        car.customGlbRoot = model;
        car.bodyGroup.add(model);
        resolve(model);
      },
      undefined,
      (err) => {
        console.warn(`[REXONA 3D] GLB unavailable for ${car.spec.name}; using procedural 3D model.`, err);
        reject(err);
      }
    );
  });
}

// Crisp lightweight car mesh for AI Traffic
export function createTrafficCarMesh(colorHex = 0x3b82f6) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.65, roughness: 0.28 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.65 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.58, 4.35), paint);
  body.position.y = 0.62;
  body.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.56, 2.25), glass);
  cabin.position.set(0, 1.15, -0.15);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), paint);
  roof.position.set(0, 1.44, -0.15);
  g.add(body, cabin, roof);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.08), headMat);
    hl.position.set(s * 0.64, 0.68, 2.18);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
    tl.position.set(s * 0.64, 0.72, -2.18);
    g.add(hl, tl);

    for (const fz of [-1.32, 1.32]) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 12), dark);
      wh.rotation.z = Math.PI / 2;
      wh.position.set(s * 0.90, 0.35, fz);
      g.add(wh);
    }
  }
  return { group: g, tailMat, headMat };
}

// Vehicle Arcade-Sim Physics Step
export function stepCarPhysics(car, input, dt, world, trafficCars, wetness, onCrash) {
  const spec = car.spec;
  const throttle = input.throttle || 0; // 0..1
  const brake = input.brake || 0;       // 0..1
  const steerInput = input.steer || 0;  // -1 (left) .. +1 (right)
  const handbrake = !!input.handbrake;

  const maxSpeedMs = (spec.topSpeedKmh / 3.6) * (car.health < 25 ? 0.75 : 1.0);
  const maxRevMs = -14.0;

  // Steering smoothing (speed-sensitive for stable highway feel)
  const speedRatio = Math.min(1, Math.abs(car.speed) / 38);
  const steerLimit = 0.56 * (1 - speedRatio * 0.38);
  const targetSteer = steerInput * steerLimit;
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 8.5);

  // Longitudinal acceleration / braking / drag
  let accelForce = 0;
  let reversing = false;

  if (throttle > 0) {
    accelForce += spec.accel * throttle * (1 - Math.max(0, car.speed) / (maxSpeedMs * 1.15));
  }
  if (brake > 0) {
    if (car.speed > 1.2) {
      accelForce -= spec.brake * brake;
    } else {
      accelForce -= spec.accel * 0.48 * brake;
      reversing = true;
    }
  }
  if (handbrake) {
    const sign = car.speed >= 0 ? -1 : 1;
    if (Math.abs(car.speed) > 0.6) accelForce += sign * spec.brake * 0.85;
    else car.speed = 0;
  }

  // Rolling resistance + aerodynamic drag
  const gripFactor = 1 - wetness * 0.24;
  const drag = car.speed * 0.22 + car.speed * Math.abs(car.speed) * 0.008;
  car.speed += (accelForce - drag) * dt;
  car.speed = THREE.MathUtils.clamp(car.speed, maxRevMs, maxSpeedMs);

  if (throttle === 0 && brake === 0 && Math.abs(car.speed) < 0.22) {
    car.speed = 0;
  }

  // Turning / drift yaw rate
  const moveDir = car.speed >= -0.05 ? 1 : -1;
  const turnSpeedScale = Math.min(1, Math.abs(car.speed) / 5.5);
  const targetYaw = -car.steer * spec.turnRate * 1.65 * turnSpeedScale * moveDir * (handbrake ? 1.48 : 1.0);
  car.yawRate += (targetYaw - car.yawRate) * Math.min(1, dt * (handbrake ? spec.driftGrip : spec.grip * gripFactor));
  car.heading += car.yawRate * dt;

  // Slip factor for tire smoke & screech audio
  car.slip = Math.min(1, Math.abs(car.yawRate) * (Math.abs(car.speed) / 22) * (handbrake ? 1.8 : 0.75) + (handbrake && Math.abs(car.speed) > 6 ? 0.65 : 0));

  // Integrate XZ position
  const nextX = car.pos.x + Math.sin(car.heading) * car.speed * dt;
  const nextZ = car.pos.z + Math.cos(car.heading) * car.speed * dt;

  // Prevent driving into the canal water off the bridges
  let clampedX = THREE.MathUtils.clamp(nextX, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
  let clampedZ = THREE.MathUtils.clamp(nextZ, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
  if (clampedZ > CANAL.zStart + 1 && clampedZ < CANAL.zEnd - 1 && !isOnBridge(clampedX, clampedZ)) {
    clampedZ = car.pos.z;
    car.speed *= -0.35;
    onCrash?.(0.45);
  }

  car.pos.x = clampedX;
  car.pos.z = clampedZ;

  // World AABB building collisions
  const radius = spec.width * 0.62;
  for (const col of world.colliders) {
    const closestX = Math.max(col.minX, Math.min(car.pos.x, col.maxX));
    const closestZ = Math.max(col.minZ, Math.min(car.pos.z, col.maxZ));
    const dx = car.pos.x - closestX;
    const dz = car.pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      const push = radius - dist + 0.02;
      car.pos.x += nx * push;
      car.pos.z += nz * push;

      const impact = Math.abs(car.speed);
      if (impact > 4.0) {
        const dmg = Math.min(18, (impact - 3.5) * 0.45);
        car.health = Math.max(0, car.health - dmg);
        car.applyDamageVisual();
        onCrash?.(Math.min(1, impact / 32));
      }
      car.speed *= -0.28;
    }
  }

  // AI Traffic vehicle collisions
  for (const tc of trafficCars) {
    const dx = car.pos.x - tc.x;
    const dz = car.pos.z - tc.z;
    const minDist = 2.7;
    const d2 = dx * dx + dz * dz;
    if (d2 < minDist * minDist) {
      const d = Math.sqrt(d2) || 0.01;
      const nx = dx / d;
      const nz = dz / d;
      const overlap = minDist - d;
      car.pos.x += nx * overlap * 0.85;
      car.pos.z += nz * overlap * 0.85;
      tc.speed = Math.max(0, tc.speed * 0.25);

      const impact = Math.abs(car.speed) + 4;
      if (impact > 6.5) {
        car.health = Math.max(0, car.health - Math.min(12, impact * 0.25));
        car.applyDamageVisual();
        onCrash?.(Math.min(1, impact / 28));
      }
      car.speed *= -0.22;
    }
  }

  // Suspension body pitch & roll for visceral realism
  const targetPitch = -THREE.MathUtils.clamp(accelForce * 0.0022, -0.055, 0.055);
  const targetRoll = THREE.MathUtils.clamp(-car.yawRate * car.speed * 0.0014, -0.085, 0.085);
  car.pitch += (targetPitch - car.pitch) * Math.min(1, dt * 8);
  car.roll += (targetRoll - car.roll) * Math.min(1, dt * 8);

  // Automatic 6-speed gearbox & RPM curve
  const speedKmh = Math.abs(car.speed) * 3.6;
  const maxKmh = spec.topSpeedKmh;
  if (car.speed < -0.5) {
    car.gear = -1;
    car.rpmRatio = Math.min(1, 0.2 + speedKmh / 48);
  } else if (speedKmh < 1.5) {
    car.gear = 0;
    car.rpmRatio = 0.14 + throttle * 0.42;
  } else {
    const g = Math.min(6, Math.max(1, Math.ceil((speedKmh / maxKmh) * 6)));
    car.gear = g;
    const bandLow = ((g - 1) / 6) * maxKmh;
    const bandHigh = (g / 6) * maxKmh;
    car.rpmRatio = THREE.MathUtils.clamp(0.28 + ((speedKmh - bandLow) / (bandHigh - bandLow)) * 0.72, 0.2, 1.0);
  }

  // Animate visual wheels & steering wheel
  car.wheelPivots.forEach((wp) => {
    if (wp.front) wp.pivot.rotation.y = -car.steer;
  });
  const wheelSpin = (car.speed * dt) / spec.wheelRadius;
  car.wheelRolls.forEach((roll) => {
    roll.rotation.x += wheelSpin;
  });
  car.steeringWheel.rotation.z = -car.steer * 2.8;

  // Brake & reverse lights
  car.taillightMat.emissiveIntensity = brake > 0 || handbrake ? 3.4 : car.headlightsOn ? 1.4 : 0.45;
  car.reverseMat.emissiveIntensity = reversing ? 2.8 : 0.0;

  car.syncTransform();
}
