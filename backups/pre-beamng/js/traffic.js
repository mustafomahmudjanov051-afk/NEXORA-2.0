// ============================================================
// REXONA 3D — AI Traffic System (Obeys Lanes & Traffic Lights)
// ============================================================
import { ROAD_CENTERS, LANE_OFFSET, getGroundHeight } from './config.js';
import { createTrafficCarMesh } from './cars.js';

const TRAFFIC_COLORS = [
  0xe2e8f0, 0x1e293b, 0xdc2626, 0x2563eb, 0x475569,
  0x0f766e, 0xf59e0b, 0x7c3aed, 0x334155, 0xfafaf9,
];

export class TrafficSystem {
  constructor(scene, world, count = 18) {
    this.scene = scene;
    this.world = world;
    this.cars = [];
    this.enabled = true;
    this.spawn(count);
  }

  spawn(count) {
    for (let i = 0; i < count; i++) {
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const road = ROAD_CENTERS[i % ROAD_CENTERS.length];
      const dir = i % 4 < 2 ? 1 : -1;
      const color = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
      const { group, tailMat, headMat } = createTrafficCarMesh(color);

      const lanePos = (i * 53) % 420 - 210;
      const x = axis === 'NS' ? road + (dir === 1 ? -LANE_OFFSET : LANE_OFFSET) : lanePos;
      const z = axis === 'EW' ? road + (dir === 1 ? LANE_OFFSET : -LANE_OFFSET) : lanePos;
      const heading = axis === 'NS' ? (dir === 1 ? 0 : Math.PI) : (dir === 1 ? Math.PI / 2 : -Math.PI / 2);

      group.position.set(x, getGroundHeight(x, z), z);
      group.rotation.y = heading;
      this.scene.add(group);

      this.cars.push({
        group,
        tailMat,
        headMat,
        axis,
        road,
        dir,
        x,
        z,
        heading,
        speed: 10 + (i % 5) * 1.6,
        maxSpeed: 10 + (i % 5) * 1.8,
      });
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    this.cars.forEach((c) => { c.group.visible = flag; });
  }

  update(dt, playerPos, nightFactor) {
    if (!this.enabled) return;

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      let blocked = false;

      const fx = Math.sin(c.heading);
      const fz = Math.cos(c.heading);

      // Obey traffic lights before entering inner intersections
      for (const rc of ROAD_CENTERS) {
        if (Math.abs(rc) > 105) continue;
        const ix = c.axis === 'NS' ? c.road : rc;
        const iz = c.axis === 'EW' ? c.road : rc;
        if (Math.abs(ix) > 105 || Math.abs(iz) > 105) continue;

        const distAhead = (ix - c.x) * fx + (iz - c.z) * fz;
        if (distAhead > 10 && distAhead < 19) {
          const state = this.world.getTrafficLightState(ix, iz, c.axis === 'NS');
          if (state !== 'green') {
            blocked = true;
            break;
          }
        }
      }

      // Brake for player car ahead
      if (!blocked && playerPos) {
        const dx = playerPos.x - c.x;
        const dz = playerPos.z - c.z;
        const ahead = dx * fx + dz * fz;
        const lat = Math.abs(-dx * fz + dz * fx);
        if (ahead > 2 && ahead < 13 && lat < 2.8) blocked = true;
      }

      // Brake for other AI car ahead
      if (!blocked) {
        for (let j = 0; j < this.cars.length; j++) {
          if (i === j) continue;
          const o = this.cars[j];
          const dx = o.x - c.x;
          const dz = o.z - c.z;
          const ahead = dx * fx + dz * fz;
          const lat = Math.abs(-dx * fz + dz * fx);
          if (ahead > 2 && ahead < 12 && lat < 2.3) {
            blocked = true;
            break;
          }
        }
      }

      const targetSpeed = blocked ? 0 : c.maxSpeed;
      c.speed += (targetSpeed - c.speed) * Math.min(1, dt * (blocked ? 5.2 : 1.9));

      c.x += fx * c.speed * dt;
      c.z += fz * c.speed * dt;

      // Wrap seamlessly at city avenue edges
      if (c.axis === 'NS') {
        if (c.z > 238) c.z = -238;
        if (c.z < -238) c.z = 238;
      } else {
        if (c.x > 238) c.x = -238;
        if (c.x < -238) c.x = 238;
      }

      c.group.position.set(c.x, getGroundHeight(c.x, c.z), c.z);
      c.group.rotation.y = c.heading;

      // Brake lights bright when stopped, headlights glow at night
      c.tailMat.color.setHex(blocked ? 0xff2222 : 0x7f1d1d);
      c.headMat.color.setHex(nightFactor > 0.35 ? 0xffffff : 0xcbd5e1);
    }
  }
}
