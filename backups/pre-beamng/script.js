// ============================================================
// REXONA 3D — Main Game Engine, Cameras, Controls & Loop
// ============================================================
import * as THREE from 'three';
import {
  CAR_SPECS,
  GRAPHICS_PRESETS,
  WEATHER_MODES,
  WORLD_BOUNDS,
  getGroundHeight,
} from './js/config.js';
import { createTexturePack } from './js/textures.js';
import { buildWorld } from './js/world.js';
import { createCarObject, loadGlbIntoCar, stepCarPhysics } from './js/cars.js';
import { TrafficSystem } from './js/traffic.js';
import { PedestrianSystem } from './js/pedestrians.js';
import { WeatherSystem } from './js/weather.js';
import { AudioEngine } from './js/audio.js';
import { UIController } from './js/ui.js';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// App State
const MODE = { MENU: 'menu', PLAY: 'play', GARAGE: 'garage' };
const CAM_MODES = ['Chase', 'Far Chase', 'Cockpit', 'Orbit'];

let appMode = MODE.MENU;
let camIdx = 0;
let inCar = true;
let activeGraphicsKey = 'high';

let renderer, scene, camera, world, textures, weather, traffic, peds, audio, ui;
let playerCar = null;
let showroomCars = []; // Extra drivable vehicles parked at REXONA Motors!
let activeCarIdx = 0;
let customColors = CAR_SPECS.map((s) => s.color);

// Player on-foot state
const footPos = new THREE.Vector3(0, 0, 62);
let footYaw = 0;
let footMesh = null;

// Mouse orbit offsets
let orbitYaw = 0;
let orbitPitch = 0.24;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let lastDragTime = 0;

// Particle FX pools (tire smoke + damage smoke + crash sparks)
const particles = [];
const particleGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
const smokeMat = new THREE.MeshBasicMaterial({ color: 0xdbe4ee, transparent: true, opacity: 0.45, depthWrite: false });
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

// Input state (Keyboard + Mobile Touch)
const keys = {};
const touch = { left: false, right: false, gas: false, brake: false, drift: false };

// Performance tracking
let fpsAccum = 0;
let fpsFrames = 0;
let currentFps = 60;
let repairCooldown = 0;
let crashCooldown = 0;
let minimapTimer = 0;

// Boot Sequence (progressive, non-blocking, guaranteed never to hang!)
async function boot() {
  audio = new AudioEngine();
  ui = new UIController({
    onPlay: startGame,
    onOpenGarage: openGarage,
    onCloseGarage: closeGarage,
    onSelectGarageCar: previewGarageCar,
    onDriveFromGarage: driveFromGarage,
    onPaintCar: paintActiveCar,
    onLoadGlbFile: handleLoadGlbFile,
    onCycleCamera: cycleCamera,
    onCycleWeather: cycleWeather,
    onWeatherChange: setWeather,
    onGraphicsChange: applyGraphics,
    onTimeChange: (h) => { weather.timeOfDay = h; },
    onAutoCycleChange: (on) => { weather.autoCycle = on; },
    onTrafficToggle: (on) => traffic?.setEnabled(on),
    onPedsToggle: (on) => peds?.setEnabled(on),
    onVolumeChange: (v) => audio.setVolume(v),
    onMuteChange: (m) => audio.setMuted(m),
    onToggleVehicle: toggleEnterExit,
    onRepair: () => repairCurrentCar('Car fully repaired!'),
    onTeleport: teleportToLandmark,
    onResetPosition: () => teleportToLandmark({ name: 'REXONA Motors', x: 0, z: 62, heading: Math.PI }),
  });

  try {
    // Stage 1: WebGL Renderer & Scene
    ui.setLoading(12, 'Initializing WebGL renderer…');
    await nextFrame();

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.12, 1300);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.prepend(renderer.domElement);

    // Stage 2: Procedural PBR Textures
    ui.setLoading(30, 'Generating PBR asphalt, glass & signage textures…');
    await nextFrame();
    textures = createTexturePack();

    // Stage 3: Build Open World City + Burj Khalifa + Bridges
    ui.setLoading(54, 'Building open-world city & Burj Khalifa…');
    await nextFrame();
    world = buildWorld(scene, textures);

    // Stage 4: Dynamic Weather, Sky Dome & PBR Reflections
    ui.setLoading(70, 'Setting up sky, reflections & weather system…');
    await nextFrame();
    const pmrem = new THREE.PMREMGenerator(renderer);
    weather = new WeatherSystem(scene, renderer, world, pmrem);

    // Auto-select balanced graphics preset for mobile vs desktop
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth <= 800;
    activeGraphicsKey = isMobile ? 'medium' : 'high';
    applyGraphics(activeGraphicsKey);
    ui.syncGraphicsButtons(activeGraphicsKey);

    // Stage 5: Spawn Player Car & Dealership Showcase Fleet
    ui.setLoading(84, 'Spawning vehicles & interiors…');
    await nextFrame();
    spawnPlayerCar(0, 0, 62, Math.PI);
    spawnShowroomFleet();
    createFootAvatar();

    // Stage 6: Populate AI Traffic & NPC Pedestrians
    ui.setLoading(94, 'Populating AI traffic & pedestrians…');
    await nextFrame();
    traffic = new TrafficSystem(scene, world, isMobile ? 12 : 18);
    peds = new PedestrianSystem(scene, isMobile ? 18 : 34);

    // Bind Input Events
    bindInputs();

    // Done! Show live 3D city immediately behind main menu
    ui.setLoading(100, 'Ready!');
    await nextFrame();
    setTimeout(() => {
      ui.hideLoading();
      ui.showMainMenu();
    }, 220);

    requestAnimationFrame(animate);
  } catch (err) {
    console.error('[REXONA 3D Boot Error]', err);
    ui.showError(err?.message || 'Could not start WebGL engine.');
  }
}

function spawnPlayerCar(idx, x, z, heading) {
  if (playerCar) {
    scene.remove(playerCar.root);
  }
  activeCarIdx = idx;
  const spec = CAR_SPECS[idx];
  playerCar = createCarObject(spec, textures, {
    x,
    z,
    heading,
    color: customColors[idx],
    plate: `RX ${100 + idx * 11}`,
    isPlayer: true,
  });
  scene.add(playerCar.root);
  playerCar.setHeadlights(weather.nightFactor > 0.35 || weather.mode === 'rain' || weather.mode === 'fog', GRAPHICS_PRESETS[activeGraphicsKey].headlightLights);
}

// Park collectible cars on the REXONA Motors dealership plinths so players can walk up and drive them!
function spawnShowroomFleet() {
  showroomCars.forEach((c) => scene.remove(c.root));
  showroomCars = [];
  const spots = world.dealershipSpots;
  spots.forEach((spot, i) => {
    const carIdx = (i + 1) % CAR_SPECS.length;
    const spec = CAR_SPECS[carIdx];
    const c = createCarObject(spec, textures, {
      x: spot.x,
      z: spot.z,
      heading: spot.heading,
      color: spec.color,
      plate: `VIP ${i + 1}`,
      isPlayer: false,
    });
    scene.add(c.root);
    showroomCars.push({ car: c, idx: carIdx });
  });
}

function createFootAvatar() {
  const g = new THREE.Group();
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.24), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 }));
  shirt.position.y = 1.1;
  shirt.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
  head.position.y = 1.6;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.68, 0.22), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  legs.position.y = 0.45;
  g.add(shirt, head, legs);
  g.visible = false;
  scene.add(g);
  footMesh = g;
}

// ---------- UI / STATE TRANSITIONS ----------
function startGame() {
  audio.unlock();
  appMode = MODE.PLAY;
  inCar = true;
  if (footMesh) footMesh.visible = false;
  orbitYaw = 0;
  orbitPitch = 0.2;
  ui.showHUD();
  ui.toast(`Driving ${playerCar.spec.name} — Press F to exit, C for camera`);
}

function openGarage() {
  audio.unlock();
  appMode = MODE.GARAGE;
  playerCar.speed = 0;
  ui.showGarage();
  ui.selectGarageCar(activeCarIdx);
}

function closeGarage() {
  if (playerCar) {
    appMode = MODE.PLAY;
    ui.showHUD();
  } else {
    appMode = MODE.MENU;
    ui.showMainMenu();
  }
}

function previewGarageCar(idx) {
  const { x, z } = playerCar.pos;
  const heading = playerCar.heading;
  spawnPlayerCar(idx, x, z, heading);
}

function driveFromGarage(idx) {
  if (idx !== activeCarIdx) previewGarageCar(idx);
  startGame();
}

function paintActiveCar(hex) {
  customColors[activeCarIdx] = hex;
  playerCar?.setColor(hex);
}

function handleLoadGlbFile(file) {
  const url = URL.createObjectURL(file);
  ui.toast(`Loading ${file.name}…`);
  loadGlbIntoCar(playerCar, url)
    .then(() => {
      ui.toast(`✅ Loaded custom 3D model: ${file.name}`);
    })
    .catch(() => {
      ui.toast('⚠ Could not parse GLB/GLTF file. Check format.');
    });
}

function cycleCamera() {
  camIdx = (camIdx + 1) % CAM_MODES.length;
  ui.toast(`Camera: ${CAM_MODES[camIdx]}`);
}

function cycleWeather() {
  const order = Object.keys(WEATHER_MODES);
  const next = order[(order.indexOf(weather.mode) + 1) % order.length];
  setWeather(next);
}

function setWeather(mode) {
  weather.applyMode(mode, true);
  ui.syncWeatherButtons(mode);
  const shouldGlow = mode === 'night' || mode === 'rain' || mode === 'fog';
  playerCar?.setHeadlights(shouldGlow, GRAPHICS_PRESETS[activeGraphicsKey].headlightLights);
  ui.toast(`Weather: ${WEATHER_MODES[mode].icon} ${WEATHER_MODES[mode].label}`);
}

function applyGraphics(key) {
  const preset = GRAPHICS_PRESETS[key];
  if (!preset) return;
  activeGraphicsKey = key;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  weather?.setGraphics(preset);
  if (playerCar) {
    playerCar.setHeadlights(playerCar.headlightsOn, preset.headlightLights);
  }
}

function repairCurrentCar(message = 'Car repaired!') {
  if (!playerCar) return;
  playerCar.repair();
  ui.toast(`🔧 ${message}`);
}

function teleportToLandmark(lm) {
  inCar = true;
  if (footMesh) footMesh.visible = false;
  playerCar.pos.set(lm.x, getGroundHeight(lm.x, lm.z), lm.z);
  playerCar.heading = lm.heading ?? 0;
  playerCar.speed = 0;
  playerCar.yawRate = 0;
  playerCar.syncTransform();
  orbitYaw = 0;
  ui.toast(`Teleported to ${lm.name}`);
}

function toggleEnterExit() {
  if (appMode !== MODE.PLAY) return;
  audio.playDoor();
  if (inCar) {
    // Exit vehicle onto driver's side
    inCar = false;
    const leftX = -Math.cos(playerCar.heading) * 2.4;
    const leftZ = Math.sin(playerCar.heading) * 2.4;
    footPos.set(playerCar.pos.x + leftX, getGroundHeight(playerCar.pos.x + leftX, playerCar.pos.z + leftZ), playerCar.pos.z + leftZ);
    footYaw = playerCar.heading;
    footMesh.position.copy(footPos);
    footMesh.visible = true;
    ui.toast('On foot — Walk up to any car and press F to drive');
  } else {
    // Enter nearest car (playerCar or any dealership showcase car!)
    let best = { type: 'player', dist: footPos.distanceTo(playerCar.pos) };
    showroomCars.forEach((sc) => {
      const d = footPos.distanceTo(sc.car.pos);
      if (d < best.dist) best = { type: 'showroom', item: sc, dist: d };
    });

    if (best.dist < 5.2) {
      if (best.type === 'showroom') {
        const sc = best.item;
        const pos = sc.car.pos.clone();
        const hd = sc.car.heading;
        spawnPlayerCar(sc.idx, pos.x, pos.z, hd);
      }
      inCar = true;
      footMesh.visible = false;
      ui.toast(`Entered ${playerCar.spec.name}`);
    } else {
      ui.toast('Move closer to a vehicle to enter!');
    }
  }
}

// ---------- PARTICLE FX ----------
function spawnParticle(pos, vel, isSpark = false, scale = 1) {
  if (particles.length > 70) return;
  const m = new THREE.Mesh(particleGeo, isSpark ? sparkMat : smokeMat);
  m.position.copy(pos);
  m.scale.setScalar(isSpark ? 0.32 * scale : 0.65 * scale);
  scene.add(m);
  particles.push({ mesh: m, vel, life: isSpark ? 0.35 : 0.9, maxLife: isSpark ? 0.35 : 0.9, isSpark });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.isSpark) p.vel.y -= 18 * dt;
    else p.mesh.scale.addScalar(dt * 1.15);
  }
}

// ---------- INPUTS (KEYBOARD, MOUSE ORBIT, MOBILE TOUCH) ----------
function bindInputs() {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    keys[k] = true;
    audio.unlock();

    if (appMode === MODE.PLAY) {
      if (k === 'c') cycleCamera();
      else if (k === 'f' || k === 'e') toggleEnterExit();
      else if (k === 'l') {
        playerCar.setHeadlights(!playerCar.headlightsOn, GRAPHICS_PRESETS[activeGraphicsKey].headlightLights);
        ui.toast(playerCar.headlightsOn ? '💡 Headlights ON' : 'Headlights OFF');
      } else if (k === 'h') {
        audio.playHorn();
      } else if (k === 'm') {
        ui.toggleMap();
      } else if (k === 'g') {
        openGarage();
      } else if (k === 'r') {
        repairCurrentCar('Car repaired!');
      } else if (k === 'escape') {
        ui.toggleMap(false);
        ui.toggleSettings(false);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });

  // Mouse drag camera orbit
  renderer.domElement.addEventListener('mousedown', (e) => {
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isDragging = false; });
  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    orbitYaw -= dx * 0.006;
    orbitPitch = THREE.MathUtils.clamp(orbitPitch + dy * 0.004, 0.04, 1.05);
    lastDragTime = performance.now();
  });

  // Mobile touch buttons
  const bindTouch = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (ev) => { ev.preventDefault(); audio.unlock(); touch[key] = true; };
    const up = (ev) => { ev.preventDefault(); touch[key] = false; };
    el.addEventListener('touchstart', down, { passive: false });
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
    el.addEventListener('mousedown', down);
    el.addEventListener('mouseup', up);
    el.addEventListener('mouseleave', up);
  };
  bindTouch('touchLeft', 'left');
  bindTouch('touchRight', 'right');
  bindTouch('touchGas', 'gas');
  bindTouch('touchBrake', 'brake');
  bindTouch('touchDrift', 'drift');

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    ui.autoDetectMobile();
    ui.updateMobileVisibility();
  });
}

// ---------- CAMERA RIG ----------
const camGoalPos = new THREE.Vector3();
const camGoalLook = new THREE.Vector3();

function updateCamera(dt, nowSec) {
  if (appMode === MODE.MENU) {
    // Cinematic slow orbit framing the hero car AND the soaring Burj Khalifa skyline
    const angle = nowSec * 0.16 - 0.55;
    camGoalPos.set(playerCar.pos.x + Math.sin(angle) * 9.5, playerCar.pos.y + 3.1, playerCar.pos.z + Math.cos(angle) * 9.5);
    camGoalLook.set(playerCar.pos.x + 12, playerCar.pos.y + 5.5, playerCar.pos.z - 42);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 4));
    camera.lookAt(camGoalLook);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 56, dt * 3);
    camera.updateProjectionMatrix();
    return;
  }

  if (appMode === MODE.GARAGE) {
    const angle = nowSec * 0.42 + orbitYaw;
    const dist = playerCar.spec.length * 1.42;
    camGoalPos.set(
      playerCar.pos.x + Math.sin(angle) * dist,
      playerCar.pos.y + 2.0 + orbitPitch * 2.2,
      playerCar.pos.z + Math.cos(angle) * dist
    );
    camGoalLook.set(playerCar.pos.x, playerCar.pos.y + 0.85, playerCar.pos.z);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 6));
    camera.lookAt(camGoalLook);
    return;
  }

  // On-foot camera
  if (!inCar) {
    const yaw = footYaw + orbitYaw;
    camGoalPos.set(footPos.x - Math.sin(yaw) * 5.2, footPos.y + 2.4 + orbitPitch * 1.8, footPos.z - Math.cos(yaw) * 5.2);
    camGoalLook.set(footPos.x, footPos.y + 1.4, footPos.z);
    camera.position.lerp(camGoalPos, Math.min(1, dt * 8));
    camera.lookAt(camGoalLook);
    return;
  }

  const modeName = CAM_MODES[camIdx];
  const speedNorm = Math.min(1, Math.abs(playerCar.speed) / 65);

  // Smoothly recenter free mouse orbit when driving forward
  if (!isDragging && performance.now() - lastDragTime > 1600 && Math.abs(playerCar.speed) > 2 && modeName !== 'Orbit') {
    orbitYaw *= Math.pow(0.25, dt);
    orbitPitch += (0.20 - orbitPitch) * Math.min(1, dt * 2.2);
  }

  if (modeName === 'Cockpit') {
    // True first-person driver cockpit view behind the live-turning steering wheel!
    const eyeLocal = playerCar.cockpitAnchor.clone();
    eyeLocal.x -= playerCar.steer * 0.05;
    playerCar.bodyGroup.localToWorld(eyeLocal);
    camera.position.copy(eyeLocal);

    const lookLocal = new THREE.Vector3(
      playerCar.cockpitAnchor.x + Math.sin(orbitYaw) * 8,
      playerCar.cockpitAnchor.y - 0.14 - orbitPitch * 0.6,
      playerCar.cockpitAnchor.z + 18
    );
    playerCar.bodyGroup.localToWorld(lookLocal);
    camera.lookAt(lookLocal);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 66 + speedNorm * 10, dt * 5);
    camera.updateProjectionMatrix();
    return;
  }

  const dist = modeName === 'Far Chase' ? 11.8 : modeName === 'Orbit' ? 9.5 : 7.8 + speedNorm * 1.8;
  const height = modeName === 'Far Chase' ? 4.4 : 2.9 + orbitPitch * 3.0;
  const angle = playerCar.heading + (modeName === 'Orbit' ? nowSec * 0.55 + orbitYaw : orbitYaw);

  camGoalPos.set(
    playerCar.pos.x - Math.sin(angle) * dist,
    playerCar.pos.y + height,
    playerCar.pos.z - Math.cos(angle) * dist
  );
  // Keep camera safely above ground
  const camGround = getGroundHeight(camGoalPos.x, camGoalPos.z);
  if (camGoalPos.y < camGround + 0.9) camGoalPos.y = camGround + 0.9;

  camGoalLook.set(
    playerCar.pos.x + Math.sin(playerCar.heading) * 4.5,
    playerCar.pos.y + 1.2,
    playerCar.pos.z + Math.cos(playerCar.heading) * 4.5
  );

  camera.position.lerp(camGoalPos, Math.min(1, dt * 7.5));
  camera.lookAt(camGoalLook);
  camera.fov = THREE.MathUtils.lerp(camera.fov, 60 + speedNorm * 16, dt * 4);
  camera.updateProjectionMatrix();
}

// ---------- MAIN ANIMATION LOOP ----------
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const nowSec = now * 0.001;

  // FPS sampling
  fpsAccum += dt;
  fpsFrames++;
  if (fpsAccum >= 0.4) {
    currentFps = fpsFrames / fpsAccum;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  repairCooldown = Math.max(0, repairCooldown - dt);
  crashCooldown = Math.max(0, crashCooldown - dt);

  let throttle = 0;
  if (appMode === MODE.PLAY) {
    if (inCar) {
      throttle = keys.w || keys.arrowup || touch.gas ? 1 : 0;
      const brake = keys.s || keys.arrowdown || touch.brake ? 1 : 0;
      const steer = (keys.d || keys.arrowright || touch.right ? 1 : 0) - (keys.a || keys.arrowleft || touch.left ? 1 : 0);
      const handbrake = !!(keys[' '] || touch.drift);

      stepCarPhysics(
        playerCar,
        { throttle, brake, steer, handbrake },
        dt,
        world,
        traffic.cars,
        weather.wetness,
        (intensity) => {
          if (crashCooldown <= 0) {
            audio.playCrash(intensity);
            for (let i = 0; i < 6; i++) {
              spawnParticle(
                playerCar.pos.clone().add(new THREE.Vector3(0, 0.8, 0)),
                new THREE.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9),
                true
              );
            }
            crashCooldown = 0.25;
          }
        }
      );

      // Tire drift smoke
      if (playerCar.slip > 0.42 && Math.abs(playerCar.speed) > 4) {
        const rearPos = new THREE.Vector3((Math.random() > 0.5 ? 0.75 : -0.75), 0.15, -playerCar.spec.wheelBase * 0.48);
        playerCar.root.localToWorld(rearPos);
        spawnParticle(rearPos, new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.2, (Math.random() - 0.5) * 1.4), false, 0.85);
      }

      // Hood damage smoke when Health < 45%
      if (playerCar.health < 45 && Math.random() < dt * 8) {
        const hoodPos = new THREE.Vector3(0, 1.1, playerCar.spec.length * 0.3);
        playerCar.root.localToWorld(hoodPos);
        spawnParticle(hoodPos, new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.5, (Math.random() - 0.5) * 0.8), false, 1.0);
      }

      // Gas Station automatic repair & service trigger!
      if (playerCar.health < 100 && repairCooldown <= 0) {
        for (const rz of world.repairZones) {
          const d = Math.hypot(playerCar.pos.x - rz.x, playerCar.pos.z - rz.z);
          if (d < rz.radius) {
            repairCurrentCar(`${rz.name}: Repaired & Refueled!`);
            repairCooldown = 5;
            break;
          }
        }
      }

      ui.setPrompt('');
    } else {
      // On-foot exploration controller
      const fwd = (keys.w || keys.arrowup || touch.gas ? 1 : 0) - (keys.s || keys.arrowdown || touch.brake ? 1 : 0);
      const strafe = (keys.d || keys.arrowright || touch.right ? 1 : 0) - (keys.a || keys.arrowleft || touch.left ? 1 : 0);
      if (strafe !== 0) footYaw -= strafe * dt * 2.4;
      const moveSpd = keys.shift ? 11 : 6.2;
      if (fwd !== 0) {
        const nextX = THREE.MathUtils.clamp(footPos.x + Math.sin(footYaw) * fwd * moveSpd * dt, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
        const nextZ = THREE.MathUtils.clamp(footPos.z + Math.cos(footYaw) * fwd * moveSpd * dt, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
        let blocked = false;
        for (const col of world.colliders) {
          if (nextX > col.minX - 0.5 && nextX < col.maxX + 0.5 && nextZ > col.minZ - 0.5 && nextZ < col.maxZ + 0.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          footPos.x = nextX;
          footPos.z = nextZ;
          footPos.y = getGroundHeight(footPos.x, footPos.z);
        }
      }
      footMesh.position.copy(footPos);
      footMesh.rotation.y = footYaw;

      // Contextual Enter Car prompt
      let nearest = { name: playerCar.spec.name, d: footPos.distanceTo(playerCar.pos) };
      showroomCars.forEach((sc) => {
        const d = footPos.distanceTo(sc.car.pos);
        if (d < nearest.d) nearest = { name: sc.car.spec.name, d };
      });
      ui.setPrompt(nearest.d < 5.2 ? `Press F to drive ${nearest.name}` : '');
    }
  }

  // Update dynamic systems
  const focusPos = inCar ? playerCar.pos : footPos;
  weather.update(dt, focusPos);
  world.update(dt, nowSec, weather.nightFactor);
  traffic.update(dt, focusPos, weather.nightFactor);
  peds.update(dt, focusPos);
  updateParticles(dt);

  // Automatic headlight glow at night/rain/fog
  if (weather.nightFactor > 0.45 && !playerCar.headlightsOn && appMode === MODE.PLAY) {
    playerCar.setHeadlights(true, GRAPHICS_PRESETS[activeGraphicsKey].headlightLights);
  }

  // Procedural Web Audio engine + tire screech + rain ambience
  audio.update({
    inCar: appMode === MODE.PLAY && inCar,
    rpmRatio: playerCar.rpmRatio,
    throttle,
    slip: playerCar.slip,
    rain: weather.rainIntensity,
    tone: playerCar.spec.engineTone,
  });

  // Update Camera
  updateCamera(dt, nowSec);

  // Render HUD & Minimap
  if (appMode === MODE.PLAY) {
    ui.updateHUD({
      speedKmh: Math.abs(playerCar.speed) * 3.6,
      gear: playerCar.gear,
      rpmRatio: playerCar.rpmRatio,
      health: playerCar.health,
      carName: playerCar.spec.name,
      camName: CAM_MODES[camIdx],
      headlightsOn: playerCar.headlightsOn,
      timeOfDay: weather.timeOfDay,
      weatherMode: weather.mode,
      fps: currentFps,
      inCar,
    });
    minimapTimer += dt;
    if (minimapTimer > 0.06) {
      ui.renderMaps(focusPos, inCar ? playerCar.heading : footYaw, traffic.cars);
      minimapTimer = 0;
    }
  }

  renderer.render(scene, camera);
}

boot();
