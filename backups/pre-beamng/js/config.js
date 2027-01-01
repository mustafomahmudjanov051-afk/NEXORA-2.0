// ============================================================
// REXONA 3D — Configuration, World Grid, Car Specs & Presets
// ============================================================

export const ROAD_CENTERS = [-210, -105, 0, 105, 210];
export const ROAD_WIDTH = 16;          // Two driving lanes + shoulder
export const LANE_OFFSET = 3.8;        // Right-hand lane center offset
export const SIDEWALK_WIDTH = 4.5;     // Each side of the road
export const CORRIDOR_HALF = ROAD_WIDTH / 2 + SIDEWALK_WIDTH; // 12.5m
export const BLOCK_SIZE = 105 - CORRIDOR_HALF * 2; // 80m x 80m interior

export const WORLD_BOUNDS = {
  minX: -270,
  maxX: 270,
  minZ: -270,
  maxZ: 385,
};

// Canal / river running East-West on the south side of downtown
export const CANAL = {
  zStart: 248,
  zEnd: 306,
  waterY: -4.2,
  bridgeDeckY: 5.5,
  bridgeRampLen: 36,
  bridgeXs: [-105, 0, 105], // Three bridges connect to South Marina Blvd
  southRoadZ: 332,
};

export const BLOCK_LAYOUT = [
  // Row z = -157.5
  { bx: -157.5, bz: -157.5, type: 'villas', name: 'Palm Villas North' },
  { bx: -52.5,  bz: -157.5, type: 'skyscrapers', name: 'Skyline District' },
  { bx: 52.5,   bz: -157.5, type: 'skyscrapers', name: 'Financial Core' },
  { bx: 157.5,  bz: -157.5, type: 'villas', name: 'Emerald Estates' },

  // Row z = -52.5
  { bx: -157.5, bz: -52.5,  type: 'gas_station', name: 'North Fuel Plaza' },
  { bx: -52.5,  bz: -52.5,  type: 'skyscrapers', name: 'Downtown West' },
  { bx: 52.5,   bz: -52.5,  type: 'burj', name: 'Burj Khalifa Plaza' },
  { bx: 157.5,  bz: -52.5,  type: 'skyscrapers', name: 'Downtown East' },

  // Row z = 52.5
  { bx: -157.5, bz: 52.5,   type: 'villas', name: 'Sunset Villas' },
  { bx: -52.5,  bz: 52.5,   type: 'mall', name: 'REXONA Grand Mall' },
  { bx: 52.5,   bz: 52.5,   type: 'dealership', name: 'REXONA Motors' },
  { bx: 157.5,  bz: 52.5,   type: 'gas_station', name: 'East Fuel Station' },

  // Row z = 157.5
  { bx: -157.5, bz: 157.5,  type: 'parking', name: 'West Parking Hub' },
  { bx: -52.5,  bz: 157.5,  type: 'park', name: 'Central Fountain Park' },
  { bx: 52.5,   bz: 157.5,  type: 'villas', name: 'Marina Villas' },
  { bx: 157.5,  bz: 157.5,  type: 'parking', name: 'Drift & Parking Lot' },
];

export const LANDMARKS = [
  { id: 'dealership', name: 'REXONA Motors', x: 0, z: 62, heading: Math.PI, icon: '🏁', color: '#38bdf8' },
  { id: 'burj', name: 'Burj Khalifa', x: 0, z: -52, heading: Math.PI, icon: '🏙️', color: '#fbbf24' },
  { id: 'mall', name: 'REXONA Mall', x: -105, z: 52, heading: Math.PI / 2, icon: '🛍️', color: '#a78bfa' },
  { id: 'bridge', name: 'Marina Bridge', x: 0, z: 222, heading: 0, icon: '🌉', color: '#22d3ee' },
  { id: 'marina', name: 'South Coastal Road', x: 0, z: 332, heading: Math.PI / 2, icon: '🌊', color: '#34d399' },
  { id: 'villas', name: 'Sunset Villas', x: -157, z: 105, heading: Math.PI / 2, icon: '🏡', color: '#fb923c' },
  { id: 'gas_east', name: 'East Gas Station', x: 157, z: 105, heading: -Math.PI / 2, icon: '⛽', color: '#f43f5e' },
  { id: 'parking', name: 'Drift & Parking Lot', x: 105, z: 157, heading: Math.PI / 2, icon: '🅿️', color: '#facc15' },
  { id: 'park', name: 'Central Park', x: -52, z: 105, heading: 0, icon: '🌳', color: '#4ade80' },
];

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low',
    pixelRatio: 0.8,
    shadows: false,
    shadowSize: 512,
    fogScale: 0.72,
    rainCount: 500,
    envIntensity: 0.65,
    headlightLights: false,
  },
  medium: {
    label: 'Medium',
    pixelRatio: 1.0,
    shadows: true,
    shadowSize: 1024,
    fogScale: 0.9,
    rainCount: 1100,
    envIntensity: 0.85,
    headlightLights: false,
  },
  high: {
    label: 'High',
    pixelRatio: 1.5,
    shadows: true,
    shadowSize: 2048,
    fogScale: 1.0,
    rainCount: 1900,
    envIntensity: 1.15,
    headlightLights: true,
  },
  ultra: {
    label: 'Ultra',
    pixelRatio: 2.0,
    shadows: true,
    shadowSize: 2048,
    fogScale: 1.25,
    rainCount: 2800,
    envIntensity: 1.4,
    headlightLights: true,
  },
};

export const WEATHER_MODES = {
  sunny: { label: 'Sunny Day', icon: '☀️', defaultTime: 13.5, rain: 0, fogDensity: 0.0012, wetness: 0.0 },
  night: { label: 'Night',     icon: '🌙', defaultTime: 22.8, rain: 0, fogDensity: 0.0018, wetness: 0.12 },
  rain:  { label: 'Rain',      icon: '🌧️', defaultTime: 17.6, rain: 1, fogDensity: 0.0034, wetness: 0.92 },
  fog:   { label: 'Fog',       icon: '🌫️', defaultTime: 7.4,  rain: 0, fogDensity: 0.0072, wetness: 0.25 },
};

// All 8 requested vehicles with unique silhouettes, GLB model slots, and physics tuning.
// Optional real GLB files can be placed in assets/models/<id>.glb and loaded via Garage or glbUrl.
export const CAR_SPECS = [
  {
    id: 'lamborghini_veneno',
    name: 'Lamborghini Veneno',
    brand: 'Lamborghini',
    category: 'Hypercar',
    style: 'veneno',
    glbUrl: null, // Drop assets/models/lamborghini_veneno.glb & set path to auto-load
    color: 0xd92626,
    accentColor: 0x11151b,
    caliperColor: 0xe62e2e,
    swatches: [0xd92626, 0x9aa2ad, 0xe5e9ee, 0x11151a, 0x17a34a, 0xf59e0b],
    hp: 750,
    engine: '6.5L V12',
    topSpeedKmh: 355,
    accel: 24.0,
    brake: 30.0,
    turnRate: 2.35,
    grip: 11.2,
    driftGrip: 3.1,
    mass: 1450,
    length: 5.02,
    width: 2.10,
    height: 1.15,
    wheelBase: 2.75,
    wheelRadius: 0.37,
    trackWidth: 1.88,
    rideHeight: 0.13,
    engineTone: 'v12',
    statSpeed: 100,
    statAccel: 98,
    statHandling: 96,
    description: 'Carbon-fiber track-bred hypercar with extreme aero, Y-shaped LEDs, and howling V12.',
  },
  {
    id: 'porsche_911',
    name: 'Porsche 911 Carrera 4S',
    brand: 'Porsche',
    category: 'Sports Coupe',
    style: 'porsche911',
    glbUrl: null,
    color: 0x2563eb,
    accentColor: 0x12161d,
    caliperColor: 0xef4444,
    swatches: [0x2563eb, 0xd4d8df, 0xdc2626, 0x111418, 0x0f766e, 0xeab308],
    hp: 450,
    engine: '3.0L Flat-6 Turbo',
    topSpeedKmh: 308,
    accel: 20.5,
    brake: 28.0,
    turnRate: 2.42,
    grip: 11.8,
    driftGrip: 3.4,
    mass: 1565,
    length: 4.52,
    width: 1.92,
    height: 1.29,
    wheelBase: 2.48,
    wheelRadius: 0.36,
    trackWidth: 1.72,
    rideHeight: 0.15,
    engineTone: 'flat6',
    statSpeed: 88,
    statAccel: 91,
    statHandling: 98,
    description: 'Iconic rear-engine silhouette with AWD grip, razor steering, and signature light bar.',
  },
  {
    id: 'ferrari',
    name: 'Ferrari F8 Tributo',
    brand: 'Ferrari',
    category: 'Supercar',
    style: 'ferrari',
    glbUrl: null,
    color: 0xe11d2a,
    accentColor: 0x14161a,
    caliperColor: 0xfacc15,
    swatches: [0xe11d2a, 0xfacc15, 0xf4f6f8, 0x101318, 0x1d4ed8, 0x7c2d12],
    hp: 710,
    engine: '3.9L Twin-Turbo V8',
    topSpeedKmh: 340,
    accel: 23.2,
    brake: 29.0,
    turnRate: 2.38,
    grip: 11.4,
    driftGrip: 3.2,
    mass: 1435,
    length: 4.61,
    width: 2.02,
    height: 1.20,
    wheelBase: 2.65,
    wheelRadius: 0.36,
    trackWidth: 1.80,
    rideHeight: 0.14,
    engineTone: 'v12',
    statSpeed: 96,
    statAccel: 96,
    statHandling: 95,
    description: 'Sculpted Rosso Corsa mid-engine icon with louvered glass V8 bay and twin-round taillights.',
  },
  {
    id: 'bmw_m5',
    name: 'BMW M5 Competition',
    brand: 'BMW',
    category: 'Performance Sedan',
    style: 'bmwm5',
    glbUrl: null,
    color: 0x0f2e59,
    accentColor: 0x10141a,
    caliperColor: 0x0ea5e9,
    swatches: [0x0f2e59, 0x12151a, 0xcbd5e1, 0x7f1d1d, 0x14532d, 0x475569],
    hp: 625,
    engine: '4.4L Twin-Turbo V8',
    topSpeedKmh: 305,
    accel: 20.0,
    brake: 26.0,
    turnRate: 2.22,
    grip: 10.6,
    driftGrip: 2.9,
    mass: 1895,
    length: 4.98,
    width: 1.96,
    height: 1.44,
    wheelBase: 2.94,
    wheelRadius: 0.38,
    trackWidth: 1.76,
    rideHeight: 0.17,
    engineTone: 'v8',
    statSpeed: 87,
    statAccel: 90,
    statHandling: 88,
    description: 'Executive M-division super sedan blending twin-kidney aggression with effortless drift balance.',
  },
  {
    id: 'mercedes_amg',
    name: 'Mercedes-Benz AMG GT',
    brand: 'Mercedes-AMG',
    category: 'Grand Tourer',
    style: 'amg',
    glbUrl: null,
    color: 0x334155,
    accentColor: 0x0f1217,
    caliperColor: 0xd97706,
    swatches: [0x334155, 0x0f1217, 0xe2e8f0, 0x065f46, 0x991b1b, 0x1e3a8a],
    hp: 630,
    engine: '4.0L Biturbo V8',
    topSpeedKmh: 315,
    accel: 20.8,
    brake: 27.0,
    turnRate: 2.26,
    grip: 10.8,
    driftGrip: 2.85,
    mass: 1920,
    length: 5.05,
    width: 1.98,
    height: 1.38,
    wheelBase: 2.90,
    wheelRadius: 0.38,
    trackWidth: 1.78,
    rideHeight: 0.16,
    engineTone: 'v8',
    statSpeed: 90,
    statAccel: 91,
    statHandling: 89,
    description: 'Muscular Panamericana-grille AMG cruiser with thunderous V8 rumble and long-hood presence.',
  },
  {
    id: 'chevrolet_cobalt',
    name: 'Chevrolet Cobalt',
    brand: 'Chevrolet',
    category: 'City Sedan',
    style: 'cobalt',
    glbUrl: null,
    color: 0xe5e7eb,
    accentColor: 0x1f2937,
    caliperColor: 0x64748b,
    swatches: [0xe5e7eb, 0x1f2937, 0x6b7280, 0x1e3a8a, 0x991b1b, 0xd6d3d1],
    hp: 106,
    engine: '1.5L Inline-4',
    topSpeedKmh: 185,
    accel: 12.6,
    brake: 22.0,
    turnRate: 2.15,
    grip: 9.8,
    driftGrip: 3.6,
    mass: 1170,
    length: 4.48,
    width: 1.78,
    height: 1.50,
    wheelBase: 2.62,
    wheelRadius: 0.33,
    trackWidth: 1.56,
    rideHeight: 0.21,
    engineTone: 'i4',
    statSpeed: 56,
    statAccel: 54,
    statHandling: 74,
    description: 'Reliable everyday sedan loved across city streets — soft ride, nimble turning, gold bowtie.',
  },
  {
    id: 'chevrolet_gentra',
    name: 'Chevrolet Gentra',
    brand: 'Chevrolet',
    category: 'Comfort Sedan',
    style: 'gentra',
    glbUrl: null,
    color: 0x111827,
    accentColor: 0x1f2937,
    caliperColor: 0x64748b,
    swatches: [0x111827, 0xf3f4f6, 0x9ca3af, 0x3b4a5e, 0x451a03, 0x7f1d1d],
    hp: 107,
    engine: '1.5L DOHC I4',
    topSpeedKmh: 180,
    accel: 12.2,
    brake: 21.5,
    turnRate: 2.18,
    grip: 9.6,
    driftGrip: 3.5,
    mass: 1245,
    length: 4.52,
    width: 1.76,
    height: 1.46,
    wheelBase: 2.60,
    wheelRadius: 0.32,
    trackWidth: 1.54,
    rideHeight: 0.20,
    engineTone: 'i4',
    statSpeed: 54,
    statAccel: 52,
    statHandling: 76,
    description: 'Classic smooth sedan with almond headlamps, chrome grille slats, and effortless cruising comfort.',
  },
  {
    id: 'chevrolet_nexia3',
    name: 'Chevrolet Nexia 3',
    brand: 'Chevrolet',
    category: 'Compact Sedan',
    style: 'nexia3',
    glbUrl: null,
    color: 0x475569,
    accentColor: 0x181c22,
    caliperColor: 0x64748b,
    swatches: [0x475569, 0xf8fafc, 0x0f172a, 0xb91c1c, 0x1d4ed8, 0xa8a29e],
    hp: 106,
    engine: '1.5L 16V I4',
    topSpeedKmh: 175,
    accel: 12.4,
    brake: 21.0,
    turnRate: 2.28,
    grip: 9.7,
    driftGrip: 3.5,
    mass: 1120,
    length: 4.33,
    width: 1.72,
    height: 1.49,
    wheelBase: 2.48,
    wheelRadius: 0.32,
    trackWidth: 1.50,
    rideHeight: 0.20,
    engineTone: 'i4',
    statSpeed: 52,
    statAccel: 53,
    statHandling: 78,
    description: 'Compact, light-footed urban sedan with sporty split grille and quick city-corner agility.',
  },
];

// Deterministic ground height query used by car physics, pedestrians, props & camera.
export function getGroundHeight(x, z) {
  if (z <= CANAL.zStart - CANAL.bridgeRampLen || z >= CANAL.zEnd + CANAL.bridgeRampLen) {
    return 0;
  }
  // Check if on one of the three bridges
  for (const bx of CANAL.bridgeXs) {
    if (Math.abs(x - bx) <= ROAD_WIDTH * 0.65) {
      if (z >= CANAL.zStart && z <= CANAL.zEnd) {
        // Gentle arch over the center of the bridge
        const t = (z - CANAL.zStart) / (CANAL.zEnd - CANAL.zStart);
        return CANAL.bridgeDeckY + Math.sin(t * Math.PI) * 1.4;
      }
      if (z < CANAL.zStart && z > CANAL.zStart - CANAL.bridgeRampLen) {
        const t = (z - (CANAL.zStart - CANAL.bridgeRampLen)) / CANAL.bridgeRampLen;
        return smoothstep(t) * CANAL.bridgeDeckY;
      }
      if (z > CANAL.zEnd && z < CANAL.zEnd + CANAL.bridgeRampLen) {
        const t = 1 - (z - CANAL.zEnd) / CANAL.bridgeRampLen;
        return smoothstep(t) * CANAL.bridgeDeckY;
      }
    }
  }
  // Inside canal water basin (not on bridge)
  if (z > CANAL.zStart + 2 && z < CANAL.zEnd - 2) {
    return CANAL.waterY;
  }
  return 0;
}

export function isOnBridge(x, z) {
  if (z < CANAL.zStart - CANAL.bridgeRampLen || z > CANAL.zEnd + CANAL.bridgeRampLen) return false;
  for (const bx of CANAL.bridgeXs) {
    if (Math.abs(x - bx) <= ROAD_WIDTH * 0.65) return true;
  }
  return false;
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
