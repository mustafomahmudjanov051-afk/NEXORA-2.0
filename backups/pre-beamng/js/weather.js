// ============================================================
// REXONA 3D — Dynamic Sky, Clouds, Rain, Fog & Day/Night Cycle
// ============================================================
import * as THREE from 'three';
import { WEATHER_MODES } from './config.js';

export class WeatherSystem {
  constructor(scene, renderer, world, pmremGenerator) {
    this.scene = scene;
    this.renderer = renderer;
    this.world = world;
    this.pmremGenerator = pmremGenerator;

    this.mode = 'sunny';
    this.timeOfDay = WEATHER_MODES.sunny.defaultTime; // 0..24
    this.autoCycle = false;
    this.wetness = 0.0;
    this.rainIntensity = 0.0;
    this.nightFactor = 0.0;
    this.fogScale = 1.0;

    // 1. Lights
    this.hemiLight = new THREE.HemisphereLight(0xbde0ff, 0x3b483d, 1.35);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dd, 2.8);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 520;
    const sc = 115;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 2. Atmospheric Fog
    this.fog = new THREE.FogExp2(0x9bc7f0, 0.0012);
    scene.fog = this.fog;

    // 3. Sky Dome Gradient Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1f6fd6) },
        horizonColor: { value: new THREE.Color(0xbce0fd) },
        bottomColor: { value: new THREE.Color(0x52657a) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(h, 0.55))
            : mix(horizonColor, bottomColor, pow(-h, 0.4));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 24, 16), this.skyMat);
    scene.add(skyDome);

    // 4. Sun Disc & Moon Disc
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
    );
    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(12, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe })
    );
    scene.add(this.sunDisc, this.moonDisc);

    // 5. Starfield for Night
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.46;
      const rad = 760;
      starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * rad;
      starPos[i * 3 + 1] = Math.cos(phi) * rad;
      starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, transparent: true, opacity: 0, depthWrite: false });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // 6. Dynamic Volumetric-Style Clouds
    this.cloudGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false });
    this.cloudMat = cloudMat;
    for (let i = 0; i < 24; i++) {
      const cluster = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(16 + (p % 2) * 8, 8, 6),
          cloudMat
        );
        puff.scale.set(1.6, 0.42, 1.1);
        puff.position.set((p - 1.2) * 18, (p % 2) * 3, (p % 3 - 1) * 7);
        cluster.add(puff);
      }
      cluster.position.set((Math.random() - 0.5) * 900, 175 + Math.random() * 55, (Math.random() - 0.5) * 900);
      this.cloudGroup.add(cluster);
    }
    scene.add(this.cloudGroup);

    // 7. Rain Streak Particles
    this.maxRain = 2800;
    this.rainCount = 1900;
    const rainPos = new Float32Array(this.maxRain * 3);
    for (let i = 0; i < this.maxRain; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 110;
      rainPos[i * 3 + 1] = Math.random() * 48;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainGeo.setDrawRange(0, this.rainCount);
    this.rainMat = new THREE.PointsMaterial({
      color: 0xcbeafe,
      size: 0.32,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, this.rainMat);
    scene.add(this.rainPoints);

    // Generate crisp procedural PBR Environment Map for realistic car paint reflections!
    this.generateEnvMap();
    this.applyMode('sunny', false);
  }

  generateEnvMap() {
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(50, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x7cb9f0, side: THREE.BackSide })
    );
    envScene.add(envSky);

    const envGround = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshBasicMaterial({ color: 0x2a3340 })
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -10;
    envScene.add(envGround);

    // Bright softbox strips to create realistic showroom reflections on clearcoat paint
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = -2; i <= 2; i++) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 45), stripMat);
      strip.position.set(i * 10, 18, 0);
      envScene.add(strip);
    }
    const rt = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = rt.texture;
  }

  applyMode(modeKey, resetTime = true) {
    if (!WEATHER_MODES[modeKey]) return;
    this.mode = modeKey;
    const preset = WEATHER_MODES[modeKey];
    if (resetTime) this.timeOfDay = preset.defaultTime;
    this.updateVisuals(0.016, new THREE.Vector3());
  }

  setGraphics(preset) {
    this.fogScale = preset.fogScale;
    this.rainCount = Math.min(this.maxRain, preset.rainCount);
    this.rainPoints.geometry.setDrawRange(0, this.rainCount);
    this.sunLight.castShadow = preset.shadows;
    if (this.sunLight.shadow.mapSize.x !== preset.shadowSize) {
      this.sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  update(dt, focusPos) {
    if (this.autoCycle) {
      this.timeOfDay = (this.timeOfDay + dt * 0.18) % 24;
    }
    this.updateVisuals(dt, focusPos);
  }

  updateVisuals(dt, focusPos) {
    const preset = WEATHER_MODES[this.mode];
    // Smooth transitions
    this.rainIntensity += (preset.rain - this.rainIntensity) * Math.min(1, dt * 1.5);
    this.wetness += (preset.wetness - this.wetness) * Math.min(1, dt * 1.2);

    // Sun angle from 0..24h (noon = 12)
    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const dayAmount = THREE.MathUtils.clamp((sunSin + 0.12) / 0.55, 0, 1);
    const sunsetAmount = THREE.MathUtils.clamp(1 - Math.abs(sunSin - 0.08) / 0.25, 0, 1);
    this.nightFactor = 1 - dayAmount;

    // Position Sun & Moon discs
    const orbitR = 520;
    this.sunDisc.position.set(sunCos * orbitR, sunSin * orbitR, -180);
    this.moonDisc.position.set(-sunCos * orbitR, -sunSin * orbitR, -180);
    this.sunDisc.visible = sunSin > -0.1 && this.rainIntensity < 0.7;
    this.moonDisc.visible = sunSin < 0.15;

    // Move directional shadow frustum cleanly around the player car for crisp nearby shadows!
    const lightDirY = Math.max(0.28, sunSin > 0 ? sunSin : -sunSin * 0.5);
    this.sunLight.position.set(
      focusPos.x + (sunSin > 0 ? sunCos : -sunCos) * 140,
      focusPos.y + lightDirY * 180,
      focusPos.z - 85
    );
    this.sunLight.target.position.copy(focusPos);

    // Sky & Fog colors
    const topDay = new THREE.Color(0x1f6fd6);
    const topSunset = new THREE.Color(0x3a4d8f);
    const topNight = new THREE.Color(0x040914);
    const topRain = new THREE.Color(0x334155);

    const horDay = new THREE.Color(0xbae0ff);
    const horSunset = new THREE.Color(0xf97316);
    const horNight = new THREE.Color(0x0d1b2a);
    const horRain = new THREE.Color(0x526071);
    const horFog = new THREE.Color(0x9eaab8);

    const topCol = topNight.clone().lerp(topDay, dayAmount).lerp(topSunset, sunsetAmount * 0.55);
    const horCol = horNight.clone().lerp(horDay, dayAmount).lerp(horSunset, sunsetAmount * 0.65);

    if (this.rainIntensity > 0.05) {
      topCol.lerp(topRain, this.rainIntensity * 0.78);
      horCol.lerp(horRain, this.rainIntensity * 0.72);
    }
    if (this.mode === 'fog') {
      topCol.lerp(horFog, 0.72);
      horCol.lerp(horFog, 0.85);
    }

    this.skyMat.uniforms.topColor.value.copy(topCol);
    this.skyMat.uniforms.horizonColor.value.copy(horCol);
    this.fog.color.copy(horCol);
    this.fog.density = preset.fogDensity / Math.max(0.55, this.fogScale);

    // Lighting intensities
    const weatherDim = 1 - this.rainIntensity * 0.42 - (this.mode === 'fog' ? 0.25 : 0);
    this.sunLight.intensity = (0.38 + dayAmount * 2.5) * weatherDim;
    this.sunLight.color.setHex(sunSin > 0 ? (sunsetAmount > 0.4 ? 0xffb36b : 0xfff5e0) : 0x9ec5ff);
    this.hemiLight.intensity = (0.32 + dayAmount * 1.1) * weatherDim;
    this.hemiLight.color.copy(horCol);
    this.renderer.toneMappingExposure = 0.88 + dayAmount * 0.34 - this.rainIntensity * 0.08;

    // Stars & Clouds
    this.starMat.opacity = Math.max(0, this.nightFactor - 0.35 - this.rainIntensity) * 0.9;
    this.cloudMat.color.copy(this.rainIntensity > 0.3 ? new THREE.Color(0x64748b) : horCol.clone().lerp(new THREE.Color(0xffffff), 0.7));
    this.cloudMat.opacity = 0.42 + this.rainIntensity * 0.38 + dayAmount * 0.16;
    this.cloudGroup.children.forEach((c, i) => {
      c.position.x += dt * (2.5 + (i % 4) * 1.1);
      if (c.position.x > 480) c.position.x = -480;
    });

    // Wet road glossy reflections!
    for (const mat of this.world.roadMaterials) {
      mat.roughness = 0.90 - this.wetness * 0.72;
      mat.metalness = 0.06 + this.wetness * 0.56;
    }

    // Night emissives (skyscraper windows, Burj Khalifa, streetlamps, dealership/mall signs)
    for (const wm of this.world.windowMaterials) {
      wm.emissiveIntensity = 0.05 + this.nightFactor * 1.35 + this.rainIntensity * 0.35;
    }
    for (const nm of this.world.nightGlowMats) {
      nm.emissiveIntensity = 0.18 + this.nightFactor * 1.65 + (this.mode === 'fog' ? 0.65 : 0);
    }

    // Falling rain animation around camera/player
    this.rainMat.opacity = this.rainIntensity * 0.62;
    this.rainPoints.visible = this.rainIntensity > 0.03;
    if (this.rainPoints.visible) {
      const posAttr = this.rainPoints.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < this.rainCount; i++) {
        let y = arr[i * 3 + 1] - dt * 42;
        if (y < 0) y = 46;
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
      this.rainPoints.position.set(focusPos.x, 0, focusPos.z);
    }
  }
}
