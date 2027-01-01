// ============================================================
// REXONA 3D — Ultra-Realistic Open-World City Builder
// ============================================================
import * as THREE from 'three';
import {
  ROAD_CENTERS,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  CORRIDOR_HALF,
  BLOCK_SIZE,
  BLOCK_LAYOUT,
  CANAL,
  getGroundHeight,
} from './config.js';
import { createSignTexture } from './textures.js';

export function buildWorld(scene, textures) {
  const colliders = [];       // { minX, maxX, minZ, maxZ, label? }
  const repairZones = [];     // { x, z, radius, name }
  const dealershipSpots = []; // { x, z, heading }
  const roadMaterials = [];   // Shared asphalt materials for wet-road reflections
  const windowMaterials = []; // Skyscraper emissive materials adjusted by day/night
  const nightGlowMats = [];   // Streetlamp bulbs, signage glows
  const animatedObjects = {
    waterMesh: null,
    beacons: [],
    fountainRings: [],
    trafficLights: [],
  };

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const addCollider = (cx, cz, w, d, label = 'building') => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      label,
    });
  };

  // Shared PBR Materials
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt.map,
    roughnessMap: textures.asphalt.roughnessMap,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.08,
  });
  roadMaterials.push(asphaltMat);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.85,
    metalness: 0.04,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.94,
    metalness: 0.0,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concrete,
    roughness: 0.82,
    metalness: 0.05,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1c2430,
    roughness: 0.42,
    metalness: 0.78,
  });

  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6ebf0,
    roughness: 0.55,
    metalness: 0.15,
  });

  const laneLineMat = new THREE.MeshBasicMaterial({ color: 0xeef2f6 });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  // Skyscraper window materials (emissive toggled at night)
  const skyMats = textures.skyscraperMaps.map((m) => {
    const mat = new THREE.MeshStandardMaterial({
      map: m.map,
      emissiveMap: m.emissiveMap,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.72,
    });
    windowMaterials.push(mat);
    return mat;
  });

  // ------------------------------------------------------------
  // 1. Base Ground, Distant Horizon & Canal Water
  // ------------------------------------------------------------
  // North mainland
  const northGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1050),
    new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.95 })
  );
  northGround.rotation.x = -Math.PI / 2;
  northGround.position.set(0, -0.14, CANAL.zStart - 525);
  northGround.receiveShadow = true;
  worldGroup.add(northGround);

  // South coastal mainland
  const southGround = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 900),
    new THREE.MeshStandardMaterial({ color: 0xc2b28f, roughness: 0.95 })
  );
  southGround.rotation.x = -Math.PI / 2;
  southGround.position.set(0, -0.14, CANAL.zEnd + 450);
  southGround.receiveShadow = true;
  worldGroup.add(southGround);

  // Canal seawall embankments
  const wallGeo = new THREE.BoxGeometry(1800, 5.2, 2.5);
  const northSeawall = new THREE.Mesh(wallGeo, concreteMat);
  northSeawall.position.set(0, -2.5, CANAL.zStart + 1.0);
  const southSeawall = new THREE.Mesh(wallGeo, concreteMat);
  southSeawall.position.set(0, -2.5, CANAL.zEnd - 1.0);
  worldGroup.add(northSeawall, southSeawall);

  // Canal shimmering water
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0b5878,
    roughness: 0.14,
    metalness: 0.72,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, CANAL.zEnd - CANAL.zStart + 4),
    waterMat
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, CANAL.waterY, (CANAL.zStart + CANAL.zEnd) / 2);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);
  animatedObjects.waterMesh = waterMesh;

  // Seawall protective railings (with gaps at the 3 bridge approaches)
  const buildSeawallRailings = (zPos) => {
    const spans = [
      [-280, -105 - ROAD_WIDTH * 0.68],
      [-105 + ROAD_WIDTH * 0.68, -ROAD_WIDTH * 0.68],
      [ROAD_WIDTH * 0.68, 105 - ROAD_WIDTH * 0.68],
      [105 + ROAD_WIDTH * 0.68, 280],
    ];
    for (const [x1, x2] of spans) {
      const len = x2 - x1;
      const cx = (x1 + x2) / 2;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.6), whiteTrimMat);
      rail.position.set(cx, 0.58, zPos);
      rail.castShadow = true;
      worldGroup.add(rail);
      addCollider(cx, zPos, len, 1.2, 'seawall');
    }
  };
  buildSeawallRailings(CANAL.zStart - 0.5);
  buildSeawallRailings(CANAL.zEnd + 0.5);

  // ------------------------------------------------------------
  // 2. Road Grid, Sidewalks, Lane Markings & Crosswalks
  // ------------------------------------------------------------
  const minRoad = -245;
  const maxRoad = 245;
  const roadLen = maxRoad - minRoad;

  // Raised city slab under the entire downtown block area
  const citySlab = new THREE.Mesh(
    new THREE.PlaneGeometry(515, 515),
    sidewalkMat
  );
  citySlab.rotation.x = -Math.PI / 2;
  citySlab.position.set(0, -0.02, -5);
  citySlab.receiveShadow = true;
  worldGroup.add(citySlab);

  // North-South & East-West roads
  for (const rc of ROAD_CENTERS) {
    // North-South avenue
    const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), asphaltMat);
    nsRoad.rotation.x = -Math.PI / 2;
    nsRoad.position.set(rc, 0.01, 0);
    nsRoad.receiveShadow = true;
    worldGroup.add(nsRoad);

    // East-West avenue
    const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, ROAD_WIDTH), asphaltMat);
    ewRoad.rotation.x = -Math.PI / 2;
    ewRoad.position.set(0, 0.015, rc);
    ewRoad.receiveShadow = true;
    worldGroup.add(ewRoad);

    // Dashed yellow double center lines
    for (let s = minRoad + 8; s < maxRoad - 8; s += 12) {
      if (ROAD_CENTERS.some((c) => Math.abs(s - c) < ROAD_WIDTH * 0.65)) continue;
      // NS center line
      const dashNS = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 5.8), yellowLineMat);
      dashNS.rotation.x = -Math.PI / 2;
      dashNS.position.set(rc, 0.032, s);
      worldGroup.add(dashNS);

      // EW center line
      const dashEW = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 0.32), yellowLineMat);
      dashEW.rotation.x = -Math.PI / 2;
      dashEW.position.set(s, 0.032, rc);
      worldGroup.add(dashEW);
    }

    // Curb strips (visual edge)
    for (const side of [-1, 1]) {
      const curbNS = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, roadLen), concreteMat);
      curbNS.position.set(rc + side * (ROAD_WIDTH / 2 + 0.18), 0.06, 0);
      curbNS.receiveShadow = true;
      worldGroup.add(curbNS);

      const curbEW = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.14, 0.35), concreteMat);
      curbEW.position.set(0, 0.06, rc + side * (ROAD_WIDTH / 2 + 0.18));
      curbEW.receiveShadow = true;
      worldGroup.add(curbEW);
    }
  }

  // South Coastal Boulevard across the canal
  const southBlvd = new THREE.Mesh(new THREE.PlaneGeometry(580, ROAD_WIDTH + 4), asphaltMat);
  southBlvd.rotation.x = -Math.PI / 2;
  southBlvd.position.set(0, 0.01, CANAL.southRoadZ);
  southBlvd.receiveShadow = true;
  worldGroup.add(southBlvd);
  for (let x = -270; x < 270; x += 14) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.35), yellowLineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.03, CANAL.southRoadZ);
    worldGroup.add(dash);
  }
  // Connect bridge exits to South Coastal Boulevard
  for (const bx of CANAL.bridgeXs) {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 60), asphaltMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(bx, 0.012, 330);
    conn.receiveShadow = true;
    worldGroup.add(conn);
  }

  // Zebra crosswalks & animated 4-way traffic lights at intersections
  const crosswalkGeo = new THREE.PlaneGeometry(1.1, 3.8);
  const crossInst = [];
  for (const ix of ROAD_CENTERS) {
    for (const iz of ROAD_CENTERS) {
      // Crosswalk stripes on 4 sides
      for (let k = -6; k <= 6; k += 2) {
        crossInst.push({ x: ix + k, z: iz - ROAD_WIDTH / 2 - 2.1, rot: 0 });
        crossInst.push({ x: ix + k, z: iz + ROAD_WIDTH / 2 + 2.1, rot: 0 });
        crossInst.push({ x: ix - ROAD_WIDTH / 2 - 2.1, z: iz + k, rot: Math.PI / 2 });
        crossInst.push({ x: ix + ROAD_WIDTH / 2 + 2.1, z: iz + k, rot: Math.PI / 2 });
      }
      // Traffic lights at inner intersections
      if (Math.abs(ix) <= 105 && Math.abs(iz) <= 105) {
        const tl = createTrafficLightIntersection(ix, iz, darkMetalMat);
        worldGroup.add(tl.group);
        animatedObjects.trafficLights.push(tl);
      }
    }
  }
  const cwMesh = new THREE.InstancedMesh(crosswalkGeo, laneLineMat, crossInst.length);
  const dummy = new THREE.Object3D();
  crossInst.forEach((c, i) => {
    dummy.position.set(c.x, 0.04, c.z);
    dummy.rotation.set(-Math.PI / 2, 0, c.rot);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cwMesh.setMatrixAt(i, dummy.matrix);
  });
  cwMesh.instanceMatrix.needsUpdate = true;
  worldGroup.add(cwMesh);

  // ------------------------------------------------------------
  // 3. Three Bridges Crossing the Canal (Main Cable-Stayed + 2 Arch)
  // ------------------------------------------------------------
  CANAL.bridgeXs.forEach((bx, idx) => {
    buildBridge(bx, idx === 1, worldGroup, asphaltMat, concreteMat, darkMetalMat, whiteTrimMat, nightGlowMats, addCollider);
  });

  // ------------------------------------------------------------
  // 4. Populate All 16 City Blocks
  // ------------------------------------------------------------
  const treePositions = [];
  const palmPositions = [];

  for (const block of BLOCK_LAYOUT) {
    // Raised subtle block base plinth
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(BLOCK_SIZE, 0.12, BLOCK_SIZE),
      block.type === 'villas' || block.type === 'park' ? grassMat : sidewalkMat
    );
    base.position.set(block.bx, 0.04, block.bz);
    base.receiveShadow = true;
    worldGroup.add(base);

    switch (block.type) {
      case 'burj':
        buildBurjKhalifaPlaza(block.bx, block.bz, worldGroup, textures, whiteTrimMat, darkMetalMat, nightGlowMats, animatedObjects, palmPositions, addCollider);
        break;
      case 'skyscrapers':
        buildSkyscraperBlock(block.bx, block.bz, worldGroup, skyMats, darkMetalMat, concreteMat, nightGlowMats, treePositions, addCollider);
        break;
      case 'mall':
        buildShoppingMall(block.bx, block.bz, worldGroup, skyMats[0], whiteTrimMat, darkMetalMat, nightGlowMats, palmPositions, addCollider);
        break;
      case 'dealership':
        buildDealership(block.bx, block.bz, worldGroup, concreteMat, whiteTrimMat, darkMetalMat, nightGlowMats, palmPositions, dealershipSpots, addCollider);
        break;
      case 'gas_station':
        buildGasStation(block.bx, block.bz, worldGroup, concreteMat, whiteTrimMat, darkMetalMat, nightGlowMats, repairZones, addCollider);
        break;
      case 'parking':
        buildParkingLot(block.bx, block.bz, worldGroup, textures.parkingLot, darkMetalMat, concreteMat, nightGlowMats, treePositions, addCollider);
        break;
      case 'villas':
        buildVillaBlock(block.bx, block.bz, worldGroup, textures, darkMetalMat, whiteTrimMat, palmPositions, treePositions, addCollider);
        break;
      case 'park':
        buildCentralPark(block.bx, block.bz, worldGroup, concreteMat, whiteTrimMat, darkMetalMat, animatedObjects, treePositions, palmPositions, addCollider);
        break;
    }
  }

  // Coastal scenic palm trees along the South Marina Boulevard
  for (let x = -240; x <= 240; x += 28) {
    if (CANAL.bridgeXs.some((bx) => Math.abs(x - bx) < 18)) continue;
    palmPositions.push({ x, z: CANAL.zEnd + 10, s: 1.05 + (Math.abs(x) % 5) * 0.06 });
    palmPositions.push({ x: x + 12, z: CANAL.southRoadZ + 18, s: 1.0 + (Math.abs(x) % 7) * 0.05 });
  }

  // ------------------------------------------------------------
  // 5. Distant Horizon Skyline Silhouettes (for massive city feel)
  // ------------------------------------------------------------
  const horizonGeo = new THREE.BoxGeometry(1, 1, 1);
  const horizonMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b52,
    roughness: 0.65,
    metalness: 0.35,
  });
  const horizonCount = 46;
  const horizonMesh = new THREE.InstancedMesh(horizonGeo, horizonMat, horizonCount);
  for (let i = 0; i < horizonCount; i++) {
    const angle = (i / horizonCount) * Math.PI * 2;
    const dist = 365 + (i % 5) * 32;
    const hx = Math.cos(angle) * dist;
    const hz = Math.sin(angle) * dist - 20;
    if (hz > CANAL.zStart - 15 && hz < CANAL.zEnd + 25) continue;
    const hw = 22 + (i % 4) * 9;
    const hd = 22 + ((i * 3) % 4) * 8;
    const hh = 26 + ((i * 7) % 11) * 10;
    dummy.position.set(hx, hh / 2 - 2, hz);
    dummy.rotation.set(0, (i * 0.4) % 1, 0);
    dummy.scale.set(hw, hh, hd);
    dummy.updateMatrix();
    horizonMesh.setMatrixAt(i, dummy.matrix);
  }
  horizonMesh.instanceMatrix.needsUpdate = true;
  worldGroup.add(horizonMesh);

  // ------------------------------------------------------------
  // 6. Instanced Trees & Palms
  // ------------------------------------------------------------
  buildInstancedTrees(treePositions, worldGroup);
  buildInstancedPalms(palmPositions, worldGroup);

  // ------------------------------------------------------------
  // 7. Instanced Streetlamps & Street Signs
  // ------------------------------------------------------------
  buildStreetlamps(worldGroup, darkMetalMat, nightGlowMats);
  buildStreetSigns(worldGroup, darkMetalMat);

  return {
    colliders,
    repairZones,
    dealershipSpots,
    roadMaterials,
    windowMaterials,
    nightGlowMats,
    animatedObjects,
    getTrafficLightState(ix, iz, isNS) {
      const tl = animatedObjects.trafficLights.find((t) => t.ix === ix && t.iz === iz);
      if (!tl) return 'green';
      return isNS ? tl.nsState : tl.ewState;
    },
    update(dt, time, nightFactor) {
      // Water ripple drift
      if (animatedObjects.waterMesh) {
        textures.waterNormal.offset.x += dt * 0.035;
        textures.waterNormal.offset.y += dt * 0.018;
      }
      // Aviation warning beacons atop Burj Khalifa & tall towers
      const pulse = Math.sin(time * 3.8) > 0.25 ? 2.6 : 0.2;
      for (const b of animatedObjects.beacons) {
        b.material.emissiveIntensity = 0.2 + nightFactor * pulse;
      }
      // Fountain animated rings
      animatedObjects.fountainRings.forEach((ring, i) => {
        const s = 1 + Math.sin(time * 2.2 + i) * 0.14;
        ring.scale.set(s, 1, s);
      });
      // Update traffic light cycles
      for (const tl of animatedObjects.trafficLights) {
        const cycle = (time + tl.offset) % 18;
        if (cycle < 7.5) { tl.nsState = 'green'; tl.ewState = 'red'; }
        else if (cycle < 9.0) { tl.nsState = 'yellow'; tl.ewState = 'red'; }
        else if (cycle < 16.5) { tl.nsState = 'red'; tl.ewState = 'green'; }
        else { tl.nsState = 'red'; tl.ewState = 'yellow'; }

        tl.nsMat.color.setHex(tl.nsState === 'green' ? 0x22c55e : tl.nsState === 'yellow' ? 0xfacc15 : 0xef4444);
        tl.ewMat.color.setHex(tl.ewState === 'green' ? 0x22c55e : tl.ewState === 'yellow' ? 0xfacc15 : 0xef4444);
      }
    },
  };
}

// ------------------------------------------------------------
// Bridge Builder (Cable-Stayed Hero Bridge + Twin Arch Bridges)
// ------------------------------------------------------------
function buildBridge(bx, isHero, group, asphaltMat, concreteMat, darkMetalMat, whiteTrimMat, nightGlowMats, addCollider) {
  const segs = 16;
  const zMin = CANAL.zStart - CANAL.bridgeRampLen;
  const zMax = CANAL.zEnd + CANAL.bridgeRampLen;
  const segLen = (zMax - zMin) / segs;

  const railMat = whiteTrimMat;
  for (let i = 0; i < segs; i++) {
    const z0 = zMin + i * segLen;
    const z1 = z0 + segLen;
    const zc = (z0 + z1) / 2;
    const y0 = getGroundHeight(bx, z0);
    const y1 = getGroundHeight(bx, z1);
    const yc = (y0 + y1) / 2;
    const dy = y1 - y0;
    const slope = Math.atan2(dy, segLen);
    const len = Math.hypot(segLen, dy) + 0.15;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 1.0, len), asphaltMat);
    deck.position.set(bx, yc - 0.5, zc);
    deck.rotation.x = -slope;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // Side concrete curbs & guardrails
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, len), railMat);
      curb.position.set(bx + side * (ROAD_WIDTH / 2 + 0.45), yc + 0.45, zc);
      curb.rotation.x = -slope;
      curb.castShadow = true;
      group.add(curb);
    }
  }

  // Side guardrail colliders
  addCollider(bx - ROAD_WIDTH / 2 - 1.1, (zMin + zMax) / 2, 1.2, zMax - zMin, 'bridge_rail');
  addCollider(bx + ROAD_WIDTH / 2 + 1.1, (zMin + zMax) / 2, 1.2, zMax - zMin, 'bridge_rail');

  // Support piers into the water
  for (const pz of [CANAL.zStart + 6, CANAL.zEnd - 6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2, 11, 3.2), concreteMat);
    pier.position.set(bx, 0.0, pz);
    group.add(pier);
  }

  if (isHero) {
    // Tall sculptural cable-stayed pylons & glowing cables
    const cableMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    const pylonGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    nightGlowMats.push(pylonGlowMat);

    for (const pz of [CANAL.zStart + 12, CANAL.zEnd - 12]) {
      for (const side of [-1, 1]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.8, 42, 2.2), whiteTrimMat);
        pylon.position.set(bx + side * (ROAD_WIDTH / 2 + 1.2), 20, pz);
        pylon.castShadow = true;
        group.add(pylon);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 34, 2.35), pylonGlowMat);
        strip.position.set(bx + side * (ROAD_WIDTH / 2 + 1.2), 22, pz);
        group.add(strip);

        // Stay cables
        for (let k = 1; k <= 4; k++) {
          const tz = pz + (pz < (CANAL.zStart + CANAL.zEnd) / 2 ? 1 : -1) * k * 5.2;
          const deckY = getGroundHeight(bx, tz);
          const start = new THREE.Vector3(bx + side * (ROAD_WIDTH / 2 + 1.2), 36 - k * 2.4, pz);
          const end = new THREE.Vector3(bx + side * (ROAD_WIDTH / 2 + 0.5), deckY + 0.8, tz);
          const cableLen = start.distanceTo(end);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cableLen, 6), cableMat);
          cable.position.copy(start).lerp(end, 0.5);
          cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
          group.add(cable);
        }
      }
      // Crossbeam joining the twin pylons
      const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 4, 1.8, 2.0), darkMetalMat);
      beam.position.set(bx, 34, pz);
      group.add(beam);
    }
  } else {
    // Sleek steel arch ribs for side bridges
    const archMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.35 });
    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry((CANAL.zEnd - CANAL.zStart) * 0.5, 0.65, 8, 28, Math.PI),
        archMat
      );
      arch.position.set(bx + side * (ROAD_WIDTH / 2 + 0.8), 4.5, (CANAL.zStart + CANAL.zEnd) / 2);
      arch.rotation.y = Math.PI / 2;
      group.add(arch);
    }
  }
}

// ------------------------------------------------------------
// BURJ KHALIFA — Iconic Triple-Lobed Stepped Spire
// ------------------------------------------------------------
function buildBurjKhalifaPlaza(bx, bz, group, textures, whiteTrimMat, darkMetalMat, nightGlowMats, animatedObjects, palmPositions, addCollider) {
  // Reflecting fountain pool encircling the base
  const poolOuter = new THREE.Mesh(
    new THREE.BoxGeometry(68, 0.45, 68),
    new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.45 })
  );
  poolOuter.position.set(bx, 0.25, bz);
  poolOuter.receiveShadow = true;
  group.add(poolOuter);

  const poolWater = new THREE.Mesh(
    new THREE.BoxGeometry(62, 0.32, 62),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.08, metalness: 0.8 })
  );
  poolWater.position.set(bx, 0.36, bz);
  group.add(poolWater);

  // Animated fountain glow rings
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(19 + i * 5, 20.1 + i * 5, 36), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(bx, 0.56, bz);
    group.add(ring);
    animatedObjects.fountainRings.push(ring);
  }

  const burjMat = new THREE.MeshStandardMaterial({
    map: textures.burjGlass.map,
    emissiveMap: textures.burjGlass.emissiveMap,
    emissive: new THREE.Color(0x9be2ff),
    emissiveIntensity: 0.14,
    roughness: 0.14,
    metalness: 0.86,
  });
  nightGlowMats.push(burjMat);

  const ribMat = new THREE.MeshStandardMaterial({ color: 0xe8f1f8, metalness: 0.78, roughness: 0.22 });

  const tower = new THREE.Group();
  tower.position.set(bx, 0.4, bz);

  // Y-shaped triple-lobed setback tiers spiraling upward like the real Burj Khalifa
  const tiers = [
    { h: 24, lobeLen: 15.5, lobeW: 7.4, rot: 0 },
    { h: 22, lobeLen: 13.8, lobeW: 6.8, rot: 0.08 },
    { h: 21, lobeLen: 12.2, lobeW: 6.2, rot: 0.16 },
    { h: 20, lobeLen: 10.6, lobeW: 5.5, rot: 0.25 },
    { h: 19, lobeLen: 9.0,  lobeW: 4.9, rot: 0.34 },
    { h: 18, lobeLen: 7.4,  lobeW: 4.2, rot: 0.44 },
    { h: 16, lobeLen: 5.8,  lobeW: 3.5, rot: 0.54 },
    { h: 14, lobeLen: 4.2,  lobeW: 2.8, rot: 0.64 },
    { h: 12, lobeLen: 2.9,  lobeW: 2.1, rot: 0.74 },
  ];

  let curY = 0;
  tiers.forEach((t, idx) => {
    // Central hexagonal core
    const core = new THREE.Mesh(new THREE.CylinderGeometry(t.lobeW * 0.78, t.lobeW * 0.86, t.h, 6), burjMat);
    core.position.y = curY + t.h / 2;
    core.castShadow = idx < 4;
    tower.add(core);

    // 3 Y-shaped wings rotated 120° apart
    for (let w = 0; w < 3; w++) {
      const ang = t.rot + (w * Math.PI * 2) / 3;
      const wingGroup = new THREE.Group();
      wingGroup.rotation.y = ang;
      const wingH = t.h * (1 - w * 0.04); // slight staggered setback per wing
      const wing = new THREE.Mesh(
        new THREE.CylinderGeometry(t.lobeW * 0.42, t.lobeW * 0.52, wingH, 10),
        burjMat
      );
      wing.scale.set(0.85, 1, 1.55);
      wing.position.set(0, curY + wingH / 2, t.lobeLen * 0.5);
      wing.castShadow = idx < 3;
      wingGroup.add(wing);

      // Metallic vertical exterior fin
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, wingH, 0.45), ribMat);
      fin.position.set(0, curY + wingH / 2, t.lobeLen * 0.94);
      wingGroup.add(fin);

      tower.add(wingGroup);
    }

    // Glowing horizontal setback collar on observation floors
    if (idx === 4 || idx === 6 || idx === 8) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(t.lobeW * 1.15, t.lobeW * 1.15, 0.9, 12),
        ribMat
      );
      ring.position.y = curY + t.h;
      tower.add(ring);
    }
    curY += t.h * 0.96;
  });

  // Soaring telescopic pinnacle spire
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 18, 12), ribMat);
  spireBase.position.y = curY + 9;
  tower.add(spireBase);
  const spireTip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.85, 24, 10), ribMat);
  spireTip.position.y = curY + 29;
  tower.add(spireTip);

  // Blinking aviation red strobe beacon
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xff1111,
    emissiveIntensity: 1.5,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), beaconMat);
  beacon.position.y = curY + 41.5;
  tower.add(beacon);
  animatedObjects.beacons.push(beacon);

  group.add(tower);

  // Corner palm trees around Burj plaza
  for (const sx of [-35, 35]) {
    for (const sz of [-35, 35]) {
      palmPositions.push({ x: bx + sx, z: bz + sz, s: 1.25 });
    }
  }

  // Plaza sign
  const signTex = createSignTexture('BURJ KHALIFA', 'DOWNTOWN PLAZA', '#061426', '#38bdf8', 512, 128);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(10, 2.6, 0.5), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(bx - 22, 2.0, bz + 35);
  sign.rotation.y = Math.PI * 0.25;
  group.add(sign);

  addCollider(bx, bz, 36, 36, 'burj_khalifa');
}

// ------------------------------------------------------------
// Skyscraper District Blocks
// ------------------------------------------------------------
function buildSkyscraperBlock(bx, bz, group, skyMats, darkMetalMat, concreteMat, nightGlowMats, treePositions, addCollider) {
  const layout = [
    { ox: -19, oz: -18, w: 28, d: 28, h: 66 + Math.abs(bx + bz) % 44, style: 'stepped' },
    { ox: 20,  oz: -19, w: 26, d: 26, h: 52 + Math.abs(bx * 2 - bz) % 38, style: 'crown' },
    { ox: -18, oz: 20,  w: 25, d: 24, h: 42 + Math.abs(bx - bz) % 36, style: 'glass' },
    { ox: 20,  oz: 19,  w: 27, d: 25, h: 58 + Math.abs(bz) % 32, style: 'helipad' },
  ];

  const ledColors = [0x38bdf8, 0x22d3ee, 0xfbbf24, 0xa855f7];

  layout.forEach((b, idx) => {
    const mat = skyMats[(idx + Math.abs(Math.floor(bx + bz))) % skyMats.length];
    const cx = bx + b.ox;
    const cz = bz + b.oz;

    // Lobby podium
    const podium = new THREE.Mesh(new THREE.BoxGeometry(b.w + 2, 6, b.d + 2), concreteMat);
    podium.position.set(cx, 3, cz);
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    // Main shaft
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mat);
    body.position.set(cx, b.h / 2, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Roofline architectural crown & neon edge
    const crownGlow = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: ledColors[idx % ledColors.length],
      emissiveIntensity: 0.45,
    });
    nightGlowMats.push(crownGlow);

    if (b.style === 'stepped') {
      const top = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.68, 12, b.d * 0.68), mat);
      top.position.set(cx, b.h + 6, cz);
      group.add(top);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.9, 14, 8), darkMetalMat);
      spire.position.set(cx, b.h + 19, cz);
      group.add(spire);
    } else if (b.style === 'crown') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 1.4, b.d + 0.8), crownGlow);
      cap.position.set(cx, b.h + 0.7, cz);
      group.add(cap);
    } else if (b.style === 'helipad') {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.6, 20), darkMetalMat);
      pad.position.set(cx, b.h + 0.3, cz);
      group.add(pad);
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.8, 5.4, 24), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, b.h + 0.65, cz);
      group.add(ring);
    } else {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.9, b.d + 0.6), crownGlow);
      trim.position.set(cx, b.h + 0.45, cz);
      group.add(trim);
    }

    addCollider(cx, cz, b.w + 2, b.d + 2, 'skyscraper');
  });

  // Corner plaza trees
  treePositions.push({ x: bx, z: bz, s: 1.0 });
  treePositions.push({ x: bx - 36, z: bz, s: 0.95 });
  treePositions.push({ x: bx + 36, z: bz, s: 0.95 });
}

// ------------------------------------------------------------
// REXONA Grand Shopping Mall
// ------------------------------------------------------------
function buildShoppingMall(bx, bz, group, glassMat, whiteTrimMat, darkMetalMat, nightGlowMats, palmPositions, addCollider) {
  const mallBody = new THREE.Mesh(new THREE.BoxGeometry(62, 16, 48), whiteTrimMat);
  mallBody.position.set(bx, 8, bz);
  mallBody.castShadow = true;
  mallBody.receiveShadow = true;
  group.add(mallBody);

  // Glass atrium front wall
  const glassFront = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 1.2), glassMat);
  glassFront.position.set(bx, 6.2, bz + 24.1);
  group.add(glassFront);

  // Curved glass skylight roof
  const skylight = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 44, 16, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x67b7e5, metalness: 0.75, roughness: 0.15, transparent: true, opacity: 0.85 })
  );
  skylight.rotation.z = Math.PI / 2;
  skylight.position.set(bx, 16, bz);
  group.add(skylight);

  // Entrance canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(30, 0.8, 9), darkMetalMat);
  canopy.position.set(bx, 6.5, bz + 28);
  canopy.castShadow = true;
  group.add(canopy);

  // Glowing Mall Sign
  const signTex = createSignTexture('REXONA MALL', 'LUXURY SHOPPING & DINING', '#091529', '#a78bfa', 768, 192);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.55 });
  nightGlowMats.push(signMat);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(26, 5.5, 0.8), signMat);
  sign.position.set(bx, 13.8, bz + 24.8);
  group.add(sign);

  // Palms along entrance plaza
  for (const px of [-26, -18, 18, 26]) {
    palmPositions.push({ x: bx + px, z: bz + 34, s: 1.0 });
  }

  addCollider(bx, bz, 62, 48, 'mall');
}

// ------------------------------------------------------------
// REXONA Motors Car Dealership (Player Spawn Hub & Showcase Plinths)
// ------------------------------------------------------------
function buildDealership(bx, bz, group, concreteMat, whiteTrimMat, darkMetalMat, nightGlowMats, palmPositions, dealershipSpots, addCollider) {
  // Showroom building placed on the eastern side so the west forecourt faces the main avenue
  const showroom = new THREE.Mesh(new THREE.BoxGeometry(36, 11, 56), darkMetalMat);
  showroom.position.set(bx + 18, 5.5, bz);
  showroom.castShadow = true;
  showroom.receiveShadow = true;
  group.add(showroom);

  // Panoramic showroom glass wall facing the player road (x = -12)
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 8.8, 50),
    new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.6 })
  );
  glass.position.set(bx + 0.1, 4.4, bz);
  group.add(glass);

  // Luminous ceiling strip inside showroom
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  for (const sx of [bx + 8, bx + 18, bx + 28]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 48), stripMat);
    strip.position.set(sx, 10.6, bz);
    group.add(strip);
  }

  // Dealership glossy forecourt deck
  const forecourt = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.18, 72),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.25 })
  );
  forecourt.position.set(bx - 18, 0.09, bz);
  forecourt.receiveShadow = true;
  group.add(forecourt);

  // Glowing dealership rooftop fascia sign
  const signTex = createSignTexture('REXONA MOTORS', 'OPEN-WORLD AUTO GALLERY', '#061224', '#38bdf8', 768, 192);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.65 });
  nightGlowMats.push(signMat);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.0, 5.2, 32), signMat);
  sign.position.set(bx + 0.2, 13.6, bz);
  group.add(sign);

  // Outdoor glowing showcase spots where extra drivable cars are parked!
  const spotZs = [bz - 24, bz - 12, bz, bz + 12, bz + 24];
  const padRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  spotZs.forEach((sz, idx) => {
    const padX = bx - 22;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.12, 24), concreteMat);
    pad.position.set(padX, 0.16, sz);
    pad.receiveShadow = true;
    group.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.35, 28), padRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(padX, 0.24, sz);
    group.add(ring);

    dealershipSpots.push({ x: padX, z: sz, heading: -Math.PI / 2, index: idx });
  });

  palmPositions.push({ x: bx - 35, z: bz - 35, s: 1.1 });
  palmPositions.push({ x: bx - 35, z: bz + 35, s: 1.1 });

  addCollider(bx + 18, bz, 36, 56, 'dealership');
}

// ------------------------------------------------------------
// Gas Station (With Repair & Refuel Zone!)
// ------------------------------------------------------------
function buildGasStation(bx, bz, group, concreteMat, whiteTrimMat, darkMetalMat, nightGlowMats, repairZones, addCollider) {
  // Asphalt pad
  const pad = new THREE.Mesh(new THREE.BoxGeometry(74, 0.14, 74), concreteMat);
  pad.position.set(bx, 0.07, bz);
  pad.receiveShadow = true;
  group.add(pad);

  // Convenience store building
  const store = new THREE.Mesh(new THREE.BoxGeometry(44, 6.2, 16), whiteTrimMat);
  store.position.set(bx, 3.1, bz - 22);
  store.castShadow = true;
  group.add(store);

  const storeSignTex = createSignTexture('REXONA MART', '24/7 • FUEL • SERVICE', '#0f172a', '#ef4444', 512, 128);
  const storeSign = new THREE.Mesh(new THREE.BoxGeometry(22, 2.8, 0.5), new THREE.MeshBasicMaterial({ map: storeSignTex }));
  storeSign.position.set(bx, 5.2, bz - 13.8);
  group.add(storeSign);

  // Fuel canopy
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 20), whiteTrimMat);
  canopyRoof.position.set(bx, 6.8, bz + 8);
  canopyRoof.castShadow = true;
  group.add(canopyRoof);

  const accentMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.45 });
  nightGlowMats.push(accentMat);
  const canopyBand = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.55, 20.4), accentMat);
  canopyBand.position.set(bx, 7.2, bz + 8);
  group.add(canopyBand);

  // 4 Canopy columns & fuel pump islands
  for (const ox of [-11, 11]) {
    for (const oz of [0, 16]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6.8, 12), darkMetalMat);
      col.position.set(bx + ox, 3.4, bz + oz);
      col.castShadow = true;
      group.add(col);
      addCollider(bx + ox, bz + oz, 1.2, 1.2, 'pillar');
    }
    // Pump box
    const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 2.2), accentMat);
    pump.position.set(bx + ox, 1.05, bz + 8);
    pump.castShadow = true;
    group.add(pump);
    addCollider(bx + ox, bz + 8, 1.5, 2.5, 'pump');
  }

  // Tall price totem pylon
  const totemTex = createSignTexture('REXONA', '98: 1.25  •  D: 0.95', '#0b1220', '#22c55e', 256, 512);
  const totem = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.5, 1.2), new THREE.MeshBasicMaterial({ map: totemTex }));
  totem.position.set(bx - 28, 4.75, bz + 26);
  group.add(totem);
  addCollider(bx - 28, bz + 26, 3.5, 1.6, 'sign');

  addCollider(bx, bz - 22, 44, 16, 'gas_store');
  repairZones.push({ x: bx, z: bz + 8, radius: 13.5, name: 'REXONA Fuel & Auto Repair' });
}

// ------------------------------------------------------------
// Parking Lot & Drift Plaza
// ------------------------------------------------------------
function buildParkingLot(bx, bz, group, parkingTex, darkMetalMat, concreteMat, nightGlowMats, treePositions, addCollider) {
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 76),
    new THREE.MeshStandardMaterial({ map: parkingTex, roughness: 0.85 })
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(bx, 0.12, bz);
  surface.receiveShadow = true;
  group.add(surface);

  // Small ticket booth at corner
  const booth = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 5), concreteMat);
  booth.position.set(bx - 30, 1.6, bz + 30);
  booth.castShadow = true;
  group.add(booth);
  addCollider(bx - 30, bz + 30, 5.2, 5.2, 'booth');

  // Corner light masts
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfef3c7, emissiveIntensity: 0.5 });
  nightGlowMats.push(bulbMat);
  for (const sx of [-32, 32]) {
    for (const sz of [-32, 32]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 12, 8), darkMetalMat);
      mast.position.set(bx + sx, 6, bz + sz);
      group.add(mast);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.0), bulbMat);
      lamp.position.set(bx + sx, 12, bz + sz);
      group.add(lamp);
    }
  }

  treePositions.push({ x: bx + 34, z: bz - 34, s: 1.0 });
  treePositions.push({ x: bx - 34, z: bz - 34, s: 1.0 });
}

// ------------------------------------------------------------
// Luxury Villas & Suburban Houses District
// ------------------------------------------------------------
function buildVillaBlock(bx, bz, group, textures, darkMetalMat, whiteTrimMat, palmPositions, treePositions, addCollider) {
  const stuccoA = new THREE.MeshStandardMaterial({ map: textures.villaWall, roughness: 0.8 });
  const stuccoB = new THREE.MeshStandardMaterial({ map: textures.houseWall, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c3a2d, roughness: 0.78 });
  const poolMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.1, metalness: 0.5 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xffd599, emissiveIntensity: 0.12, roughness: 0.15, metalness: 0.7 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });

  const plots = [
    { ox: -19, oz: -19, modern: true },
    { ox: 19,  oz: -19, modern: false },
    { ox: -19, oz: 19,  modern: false },
    { ox: 19,  oz: 19,  modern: true },
  ];

  plots.forEach((p, idx) => {
    const cx = bx + p.ox;
    const cz = bz + p.oz;

    // Low garden perimeter wall segments
    const wall = new THREE.Mesh(new THREE.BoxGeometry(28, 1.3, 0.45), fenceMat);
    wall.position.set(cx, 0.65, cz - 14);
    group.add(wall);

    if (p.modern) {
      // Modern luxury two-story villa
      const lower = new THREE.Mesh(new THREE.BoxGeometry(19, 4.4, 15), stuccoA);
      lower.position.set(cx, 2.2, cz - 2);
      lower.castShadow = true;
      lower.receiveShadow = true;
      group.add(lower);

      const upper = new THREE.Mesh(new THREE.BoxGeometry(15, 4.0, 12), idx % 2 === 0 ? whiteTrimMat : stuccoB);
      upper.position.set(cx - 2, 6.2, cz - 3);
      upper.castShadow = true;
      group.add(upper);

      // Large panoramic glass window
      const glass = new THREE.Mesh(new THREE.BoxGeometry(11, 2.8, 0.4), winMat);
      glass.position.set(cx - 2, 6.1, cz + 3.1);
      group.add(glass);

      const lowerGlass = new THREE.Mesh(new THREE.BoxGeometry(12, 2.9, 0.4), winMat);
      lowerGlass.position.set(cx, 2.1, cz + 5.6);
      group.add(lowerGlass);

      // Turquoise backyard swimming pool
      const pool = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 5.5), poolMat);
      pool.position.set(cx + 3, 0.16, cz + 10.2);
      group.add(pool);

      palmPositions.push({ x: cx - 10, z: cz + 9, s: 0.92 });
      addCollider(cx, cz - 2, 19, 15, 'villa');
    } else {
      // Classic pitched-roof house
      const body = new THREE.Mesh(new THREE.BoxGeometry(16, 4.8, 14), stuccoB);
      body.position.set(cx, 2.4, cz - 1);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 4.2, 4), roofMat);
      roof.position.set(cx, 6.9, cz - 1);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      group.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.8, 0.35), darkMetalMat);
      door.position.set(cx, 1.4, cz + 6.1);
      group.add(door);

      for (const wx of [-4.5, 4.5]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 0.35), winMat);
        win.position.set(cx + wx, 2.7, cz + 6.1);
        group.add(win);
      }

      treePositions.push({ x: cx + 10, z: cz + 9, s: 0.9 });
      addCollider(cx, cz - 1, 16, 14, 'house');
    }
  });
}

// ------------------------------------------------------------
// Central Fountain Park
// ------------------------------------------------------------
function buildCentralPark(bx, bz, group, concreteMat, whiteTrimMat, darkMetalMat, animatedObjects, treePositions, palmPositions, addCollider) {
  // Cross stone paths
  const path1 = new THREE.Mesh(new THREE.PlaneGeometry(76, 8), concreteMat);
  path1.rotation.x = -Math.PI / 2;
  path1.position.set(bx, 0.13, bz);
  path1.receiveShadow = true;
  const path2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 76), concreteMat);
  path2.rotation.x = -Math.PI / 2;
  path2.position.set(bx, 0.13, bz);
  path2.receiveShadow = true;
  group.add(path1, path2);

  // Central ornate fountain
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(10, 10.5, 1.2, 24), whiteTrimMat);
  basin.position.set(bx, 0.6, bz);
  basin.receiveShadow = true;
  group.add(basin);

  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(9.0, 9.0, 0.4, 24),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.6 })
  );
  fWater.position.set(bx, 1.08, bz);
  group.add(fWater);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, 3.6, 14), whiteTrimMat);
  spout.position.set(bx, 2.2, bz);
  group.add(spout);

  const jet = new THREE.Mesh(
    new THREE.RingGeometry(2.0, 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  jet.rotation.x = -Math.PI / 2;
  jet.position.set(bx, 1.32, bz);
  group.add(jet);
  animatedObjects.fountainRings.push(jet);

  addCollider(bx, bz, 18, 18, 'fountain');

  // Lush park trees & palms
  for (const sx of [-26, -15, 15, 26]) {
    for (const sz of [-26, 26]) {
      if (Math.abs(sx) === 15) palmPositions.push({ x: bx + sx, z: bz + sz, s: 1.05 });
      else treePositions.push({ x: bx + sx, z: bz + sz, s: 1.15 });
    }
  }
}

// ------------------------------------------------------------
// Traffic Lights (Animated)
// ------------------------------------------------------------
function createTrafficLightIntersection(ix, iz, poleMat) {
  const group = new THREE.Group();
  const nsMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const ewMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const corners = [
    { x: ix - 10, z: iz - 10, mat: nsMat },
    { x: ix + 10, z: iz + 10, mat: nsMat },
    { x: ix + 10, z: iz - 10, mat: ewMat },
    { x: ix - 10, z: iz + 10, mat: ewMat },
  ];

  corners.forEach((c) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), poleMat);
    pole.position.set(c.x, 3.1, c.z);
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), poleMat);
    arm.position.set(c.x + (c.x < ix ? 1.2 : -1.2), 6.0, c.z);
    group.add(arm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.45), poleMat);
    head.position.set(c.x + (c.x < ix ? 2.2 : -2.2), 5.65, c.z);
    group.add(head);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), c.mat);
    bulb.position.set(c.x + (c.x < ix ? 2.2 : -2.2), 5.65, c.z);
    group.add(bulb);
  });

  return {
    ix,
    iz,
    group,
    nsMat,
    ewMat,
    nsState: 'green',
    ewState: 'red',
    offset: Math.abs(ix * 0.05 + iz * 0.07) % 18,
  };
}

// ------------------------------------------------------------
// Instanced Trees & Palms (Huge FPS Boost on Intel MacBook Pro)
// ------------------------------------------------------------
function buildInstancedTrees(positions, group) {
  if (!positions.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.0, 7);
  const crownGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e6f3d, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, positions.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    const s = p.s || 1;
    dummy.position.set(p.x, 2.0 * s, p.z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 4.8 * s, p.z);
    dummy.scale.set(s * 1.1, s * 0.95, s * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);
}

function buildInstancedPalms(positions, group) {
  if (!positions.length) return;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 7.6, 7);
  const frondGeo = new THREE.ConeGeometry(2.4, 1.3, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c43, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3d, roughness: 0.78 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
  const crowns = new THREE.InstancedMesh(frondGeo, leafMat, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((p, i) => {
    const s = p.s || 1;
    dummy.position.set(p.x, 3.8 * s, p.z);
    dummy.rotation.set(0.05, i * 0.9, 0.04);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x + 0.12, 7.7 * s, p.z);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s * 1.15, s * 0.9, s * 1.15);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);
}

// ------------------------------------------------------------
// Instanced Streetlamps (Auto-Glow at Night/Fog/Rain)
// ------------------------------------------------------------
function buildStreetlamps(group, poleMat, nightGlowMats) {
  const lampPos = [];
  for (const rc of ROAD_CENTERS) {
    for (let s = -225; s <= 225; s += 52) {
      if (ROAD_CENTERS.some((c) => Math.abs(s - c) < CORRIDOR_HALF + 3)) continue;
      lampPos.push({ x: rc + ROAD_WIDTH / 2 + 1.8, z: s, rot: Math.PI });
      lampPos.push({ x: rc - ROAD_WIDTH / 2 - 1.8, z: s + 26, rot: 0 });
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.5, 6);
  const bulbGeo = new THREE.BoxGeometry(1.1, 0.22, 0.45);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xffdd88,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });
  nightGlowMats.push(bulbMat);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPos.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampPos.length);
  const dummy = new THREE.Object3D();
  lampPos.forEach((p, i) => {
    dummy.position.set(p.x, 3.75, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    const dx = Math.cos(p.rot) * 0.9;
    dummy.position.set(p.x + dx, 7.5, p.z);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  poles.instanceMatrix.needsUpdate = true;
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(poles, bulbs);
}

// ------------------------------------------------------------
// Road Signs (Speed Limit 60 / Highway 100 / Directional)
// ------------------------------------------------------------
function buildStreetSigns(group, poleMat) {
  const speed60 = createSignTexture('60', 'KM/H', '#ffffff', '#ef4444', 128, 128);
  const speed100 = createSignTexture('100', 'HIGHWAY', '#ffffff', '#0ea5e9', 128, 128);
  const dirBurj = createSignTexture('BURJ KHALIFA ↑', 'REXONA MALL ←', '#064e3b', '#ffffff', 256, 128);

  const signs = [
    { x: 9.5, z: 32, tex: speed60, w: 1.4, h: 1.4 },
    { x: 9.5, z: -32, tex: speed60, w: 1.4, h: 1.4 },
    { x: 9.5, z: 185, tex: speed100, w: 1.6, h: 1.6 },
    { x: 9.5, z: 75, tex: dirBurj, w: 3.4, h: 1.6 },
    { x: -95.5, z: 32, tex: speed60, w: 1.4, h: 1.4 },
    { x: 114.5, z: 32, tex: speed60, w: 1.4, h: 1.4 },
  ];

  signs.forEach((s) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), poleMat);
    pole.position.set(s.x, 1.8, s.z);
    group.add(pole);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(s.w, s.h, 0.12),
      new THREE.MeshBasicMaterial({ map: s.tex })
    );
    board.position.set(s.x, 3.6, s.z);
    group.add(board);
  });
}
