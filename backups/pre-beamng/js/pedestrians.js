// ============================================================
// REXONA 3D — Animated NPC Pedestrians on Sidewalks
// ============================================================
import * as THREE from 'three';
import { ROAD_CENTERS, ROAD_WIDTH } from './config.js';

const SHIRT_COLORS = [0x3b82f6, 0xef4444, 0xf8fafc, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899, 0x1e293b];
const SKIN_COLORS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x3b4d63, 0x44403c, 0x172554];

export class PedestrianSystem {
  constructor(scene, count = 34) {
    this.scene = scene;
    this.npcs = [];
    this.enabled = true;
    this.spawn(count);
  }

  spawn(count) {
    const headGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.56, 0.22);
    const limbGeo = new THREE.BoxGeometry(0.12, 0.52, 0.13);

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const skinMat = new THREE.MeshStandardMaterial({ color: SKIN_COLORS[i % SKIN_COLORS.length], roughness: 0.78 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: SHIRT_COLORS[i % SHIRT_COLORS.length], roughness: 0.85 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: PANTS_COLORS[i % PANTS_COLORS.length], roughness: 0.88 });

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.08;
      torso.castShadow = true;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.54;
      head.castShadow = true;

      const leftLeg = new THREE.Mesh(limbGeo, pantsMat);
      leftLeg.position.set(-0.10, 0.54, 0);
      const rightLeg = new THREE.Mesh(limbGeo, pantsMat);
      rightLeg.position.set(0.10, 0.54, 0);

      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.scale.set(0.85, 0.88, 0.85);
      leftArm.position.set(-0.26, 1.08, 0);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.scale.set(0.85, 0.88, 0.85);
      rightArm.position.set(0.26, 1.08, 0);

      g.add(torso, head, leftLeg, rightLeg, leftArm, rightArm);

      // Place cleanly on sidewalks beside downtown avenues
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const road = ROAD_CENTERS[(i % 3) + 1]; // Inner scenic avenues -105, 0, 105
      const side = i % 4 < 2 ? 1 : -1;
      const offset = ROAD_WIDTH / 2 + 2.3;
      const along = ((i * 37) % 360) - 180;
      const dir = i % 3 === 0 ? 1 : -1;

      const x = axis === 'NS' ? road + side * offset : along;
      const z = axis === 'EW' ? road + side * offset : along;

      g.position.set(x, 0.08, z);
      this.scene.add(g);

      this.npcs.push({
        group: g,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        axis,
        side,
        x,
        z,
        dir,
        speed: 1.3 + (i % 4) * 0.25,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    this.npcs.forEach((n) => { n.group.visible = flag; });
  }

  update(dt, playerPos) {
    if (!this.enabled) return;

    for (const n of this.npcs) {
      let spd = n.speed;
      // React & dodge slightly if player drives right beside them
      if (playerPos) {
        const dx = n.x - playerPos.x;
        const dz = n.z - playerPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 36) {
          spd = n.speed * 2.2;
          const d = Math.sqrt(d2) || 1;
          n.x += (dx / d) * dt * 2.4;
          n.z += (dz / d) * dt * 2.4;
        }
      }

      if (n.axis === 'NS') {
        n.z += n.dir * spd * dt;
        if (n.z > 215 || n.z < -215) n.dir *= -1;
        n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
      } else {
        n.x += n.dir * spd * dt;
        if (n.x > 215 || n.x < -215) n.dir *= -1;
        n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      n.phase += dt * spd * 4.6;
      const swing = Math.sin(n.phase) * 0.55;
      n.leftLeg.rotation.x = swing;
      n.rightLeg.rotation.x = -swing;
      n.leftArm.rotation.x = -swing * 0.7;
      n.rightArm.rotation.x = swing * 0.7;

      n.group.position.set(n.x, 0.08 + Math.abs(Math.cos(n.phase)) * 0.04, n.z);
    }
  }
}
