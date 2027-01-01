// ============================================================
// REXONA 3D — Premium UI Controller, Minimap, World Map & Garage
// ============================================================
import {
  CAR_SPECS,
  ROAD_CENTERS,
  CANAL,
  LANDMARKS,
  GRAPHICS_PRESETS,
  WEATHER_MODES,
  WORLD_BOUNDS,
} from './config.js';

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.toastTimer = null;
    this.mapOpen = false;
    this.selectedCarIdx = 0;

    // Cache DOM elements
    this.el = {
      loading: document.getElementById('loading'),
      loadBar: document.getElementById('loadBar'),
      loadLabel: document.getElementById('loadLabel'),
      loadPct: document.getElementById('loadPct'),
      mainMenu: document.getElementById('mainMenu'),
      hud: document.getElementById('hud'),
      garagePanel: document.getElementById('garagePanel'),
      settingsPanel: document.getElementById('settingsPanel'),
      mapModal: document.getElementById('mapModal'),
      toast: document.getElementById('toast'),
      contextPrompt: document.getElementById('contextPrompt'),
      speedVal: document.getElementById('speedVal'),
      gearVal: document.getElementById('gearVal'),
      rpmArc: document.getElementById('rpmArc'),
      healthBar: document.getElementById('healthBar'),
      healthVal: document.getElementById('healthVal'),
      carHudName: document.getElementById('carHudName'),
      camBadge: document.getElementById('camBadge'),
      lightBadge: document.getElementById('lightBadge'),
      weatherLabel: document.getElementById('weatherLabel'),
      clockLabel: document.getElementById('clockLabel'),
      fpsBadge: document.getElementById('fpsBadge'),
      minimapCanvas: document.getElementById('minimapCanvas'),
      worldMapCanvas: document.getElementById('worldMapCanvas'),
      mobileControls: document.getElementById('mobileControls'),
      // Garage elements
      carList: document.getElementById('carList'),
      gCarName: document.getElementById('gCarName'),
      gCarCat: document.getElementById('gCarCat'),
      gCarDesc: document.getElementById('gCarDesc'),
      gCarEngine: document.getElementById('gCarEngine'),
      gCarHP: document.getElementById('gCarHP'),
      gStatSpeed: document.getElementById('gStatSpeed'),
      gStatAccel: document.getElementById('gStatAccel'),
      gStatHandle: document.getElementById('gStatHandle'),
      gSwatches: document.getElementById('gSwatches'),
      glbInput: document.getElementById('glbInput'),
      landmarkList: document.getElementById('landmarkList'),
    };

    this.miniCtx = this.el.minimapCanvas?.getContext('2d');
    this.mapCtx = this.el.worldMapCanvas?.getContext('2d');

    this.bindEvents();
    this.populateGarage();
    this.populateLandmarks();
    this.autoDetectMobile();
  }

  setLoading(pct, label) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (this.el.loadBar) this.el.loadBar.style.width = `${clamped}%`;
    if (this.el.loadPct) this.el.loadPct.textContent = `${clamped}%`;
    if (this.el.loadLabel) this.el.loadLabel.textContent = label;
  }

  hideLoading() {
    this.el.loading?.classList.add('done');
  }

  showError(msg) {
    if (!this.el.loading) return;
    this.el.loading.classList.remove('done');
    this.el.loading.innerHTML = `
      <div class="load-box">
        <div class="brand-title">REXONA <span>3D</span></div>
        <p style="color:#f87171;margin:14px 0;font-size:14px">${msg}</p>
        <p style="color:#94a3b8;font-size:12px;margin-bottom:18px">
          Make sure you are running through a local server (e.g. <code>./start.sh</code>) with Chrome.
        </p>
        <button class="btn-primary" onclick="location.reload()">RETRY</button>
      </div>`;
  }

  showMainMenu() {
    this.el.mainMenu?.classList.remove('hidden');
    this.el.hud?.classList.add('hidden');
    this.el.garagePanel?.classList.add('hidden');
    this.el.settingsPanel?.classList.add('hidden');
    this.el.mapModal?.classList.add('hidden');
    this.el.mobileControls?.classList.add('hidden');
  }

  showHUD() {
    this.el.mainMenu?.classList.add('hidden');
    this.el.hud?.classList.remove('hidden');
    this.el.garagePanel?.classList.add('hidden');
    this.el.settingsPanel?.classList.add('hidden');
    this.el.mapModal?.classList.add('hidden');
    this.mapOpen = false;
    this.updateMobileVisibility();
  }

  showGarage() {
    this.el.mainMenu?.classList.add('hidden');
    this.el.hud?.classList.add('hidden');
    this.el.settingsPanel?.classList.add('hidden');
    this.el.mapModal?.classList.add('hidden');
    this.el.garagePanel?.classList.remove('hidden');
    this.el.mobileControls?.classList.add('hidden');
    this.selectGarageCar(this.selectedCarIdx);
  }

  toggleSettings(force) {
    const show = typeof force === 'boolean' ? force : this.el.settingsPanel.classList.contains('hidden');
    this.el.settingsPanel.classList.toggle('hidden', !show);
    if (show) this.el.mapModal.classList.add('hidden');
  }

  toggleMap(force) {
    this.mapOpen = typeof force === 'boolean' ? force : !this.mapOpen;
    this.el.mapModal.classList.toggle('hidden', !this.mapOpen);
    if (this.mapOpen) this.el.settingsPanel.classList.add('hidden');
  }

  toast(msg, duration = 2400) {
    if (!this.el.toast) return;
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, duration);
  }

  setPrompt(text) {
    if (!this.el.contextPrompt) return;
    if (!text) {
      this.el.contextPrompt.classList.add('hidden');
    } else {
      this.el.contextPrompt.textContent = text;
      this.el.contextPrompt.classList.remove('hidden');
    }
  }

  autoDetectMobile() {
    this.mobilePref = 'auto';
    this.isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 860;
  }

  setMobilePref(pref) {
    this.mobilePref = pref;
    this.updateMobileVisibility();
  }

  updateMobileVisibility() {
    const inHud = !this.el.hud.classList.contains('hidden');
    const show = inHud && (this.mobilePref === 'on' || (this.mobilePref === 'auto' && this.isTouch));
    this.el.mobileControls?.classList.toggle('hidden', !show);
  }

  populateGarage() {
    if (!this.el.carList) return;
    this.el.carList.innerHTML = '';
    CAR_SPECS.forEach((spec, idx) => {
      const btn = document.createElement('button');
      btn.className = 'car-card' + (idx === 0 ? ' active' : '');
      btn.dataset.idx = idx;
      btn.innerHTML = `
        <span class="car-dot" style="background:#${spec.color.toString(16).padStart(6, '0')}"></span>
        <div class="car-card-meta">
          <div class="car-card-name">${spec.name}</div>
          <div class="car-card-sub">${spec.category} • ${spec.hp} HP</div>
        </div>`;
      btn.addEventListener('click', () => this.selectGarageCar(idx));
      this.el.carList.appendChild(btn);
    });
  }

  selectGarageCar(idx) {
    this.selectedCarIdx = idx;
    const spec = CAR_SPECS[idx];
    document.querySelectorAll('.car-card').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    this.el.gCarName.textContent = spec.name;
    this.el.gCarCat.textContent = spec.category;
    this.el.gCarDesc.textContent = spec.description;
    this.el.gCarEngine.textContent = spec.engine;
    this.el.gCarHP.textContent = `${spec.hp} HP • ${spec.topSpeedKmh} KM/H`;
    this.el.gStatSpeed.style.width = `${spec.statSpeed}%`;
    this.el.gStatAccel.style.width = `${spec.statAccel}%`;
    this.el.gStatHandle.style.width = `${spec.statHandling}%`;

    this.el.gSwatches.innerHTML = '';
    spec.swatches.forEach((hex) => {
      const sw = document.createElement('button');
      sw.className = 'swatch';
      sw.style.background = `#${hex.toString(16).padStart(6, '0')}`;
      sw.title = 'Paint Color';
      sw.addEventListener('click', () => this.cb.onPaintCar?.(hex));
      this.el.gSwatches.appendChild(sw);
    });

    this.cb.onSelectGarageCar?.(idx);
  }

  populateLandmarks() {
    if (!this.el.landmarkList) return;
    this.el.landmarkList.innerHTML = '';
    LANDMARKS.forEach((lm) => {
      const btn = document.createElement('button');
      btn.className = 'landmark-btn';
      btn.innerHTML = `<span>${lm.icon}</span> ${lm.name}`;
      btn.addEventListener('click', () => {
        this.cb.onTeleport?.(lm);
        this.toggleMap(false);
      });
      this.el.landmarkList.appendChild(btn);
    });
  }

  bindEvents() {
    // Menu buttons
    document.getElementById('btnPlay')?.addEventListener('click', () => this.cb.onPlay?.());
    document.getElementById('btnMenuGarage')?.addEventListener('click', () => this.cb.onOpenGarage?.());
    document.getElementById('btnMenuSettings')?.addEventListener('click', () => this.toggleSettings(true));

    // HUD top bar quick buttons
    document.getElementById('btnHudGarage')?.addEventListener('click', () => this.cb.onOpenGarage?.());
    document.getElementById('btnHudSettings')?.addEventListener('click', () => this.toggleSettings());
    document.getElementById('btnHudMap')?.addEventListener('click', () => this.toggleMap());
    document.getElementById('btnHudCam')?.addEventListener('click', () => this.cb.onCycleCamera?.());
    document.getElementById('btnHudWeather')?.addEventListener('click', () => this.cb.onCycleWeather?.());
    document.getElementById('btnHudExit')?.addEventListener('click', () => this.cb.onToggleVehicle?.());
    document.getElementById('btnHudRepair')?.addEventListener('click', () => this.cb.onRepair?.());
    document.getElementById('minimapWrap')?.addEventListener('click', () => this.toggleMap(true));

    // Garage actions
    document.getElementById('btnDriveSelected')?.addEventListener('click', () => this.cb.onDriveFromGarage?.(this.selectedCarIdx));
    document.getElementById('btnGarageBack')?.addEventListener('click', () => this.cb.onCloseGarage?.());
    document.getElementById('btnLoadGlb')?.addEventListener('click', () => this.el.glbInput?.click());
    this.el.glbInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        this.cb.onLoadGlbFile?.(file);
        e.target.value = '';
      }
    });

    // Settings panel controls
    document.getElementById('btnCloseSettings')?.addEventListener('click', () => this.toggleSettings(false));
    document.getElementById('btnCloseMap')?.addEventListener('click', () => this.toggleMap(false));

    document.querySelectorAll('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-gfx]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.cb.onGraphicsChange?.(btn.dataset.gfx);
      });
    });

    document.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.syncWeatherButtons(btn.dataset.weather);
        this.cb.onWeatherChange?.(btn.dataset.weather);
      });
    });

    document.getElementById('timeSlider')?.addEventListener('input', (e) => {
      this.cb.onTimeChange?.(parseFloat(e.target.value));
    });
    document.getElementById('toggleCycle')?.addEventListener('change', (e) => {
      this.cb.onAutoCycleChange?.(e.target.checked);
    });
    document.getElementById('toggleTraffic')?.addEventListener('change', (e) => {
      this.cb.onTrafficToggle?.(e.target.checked);
    });
    document.getElementById('togglePeds')?.addEventListener('change', (e) => {
      this.cb.onPedsToggle?.(e.target.checked);
    });
    document.getElementById('toggleFps')?.addEventListener('change', (e) => {
      this.el.fpsBadge.classList.toggle('hidden', !e.target.checked);
    });
    document.getElementById('volumeSlider')?.addEventListener('input', (e) => {
      this.cb.onVolumeChange?.(parseFloat(e.target.value));
    });
    document.getElementById('toggleMute')?.addEventListener('change', (e) => {
      this.cb.onMuteChange?.(e.target.checked);
    });
    document.getElementById('mobileSelect')?.addEventListener('change', (e) => {
      this.setMobilePref(e.target.value);
    });
    document.getElementById('btnResetPos')?.addEventListener('click', () => {
      this.cb.onResetPosition?.();
      this.toggleSettings(false);
    });
  }

  syncWeatherButtons(mode) {
    document.querySelectorAll('[data-weather]').forEach((b) => {
      b.classList.toggle('active', b.dataset.weather === mode);
    });
    const wm = WEATHER_MODES[mode];
    if (wm && this.el.weatherLabel) {
      this.el.weatherLabel.textContent = `${wm.icon} ${wm.label}`;
    }
  }

  syncGraphicsButtons(key) {
    document.querySelectorAll('[data-gfx]').forEach((b) => {
      b.classList.toggle('active', b.dataset.gfx === key);
    });
  }

  updateHUD({ speedKmh, gear, rpmRatio, health, carName, camName, headlightsOn, timeOfDay, weatherMode, fps, inCar }) {
    if (this.el.speedVal) this.el.speedVal.textContent = inCar ? Math.round(speedKmh) : '—';
    if (this.el.gearVal) {
      this.el.gearVal.textContent = !inCar ? 'FOOT' : gear === -1 ? 'R' : gear === 0 ? 'N' : `D${gear}`;
    }
    if (this.el.rpmArc) {
      // Total arc circumference = 251.2
      const dashOffset = 251.2 * (1 - Math.min(1, Math.max(0.02, inCar ? rpmRatio : 0)));
      this.el.rpmArc.style.strokeDashoffset = dashOffset;
      this.el.rpmArc.style.stroke = rpmRatio > 0.85 ? '#ef4444' : rpmRatio > 0.65 ? '#f59e0b' : '#38bdf8';
    }
    const h = Math.round(health);
    if (this.el.healthBar) {
      this.el.healthBar.style.width = `${h}%`;
      this.el.healthBar.style.background = h > 60 ? '#22c55e' : h > 30 ? '#f59e0b' : '#ef4444';
    }
    if (this.el.healthVal) this.el.healthVal.textContent = `${h}%`;
    if (this.el.carHudName) this.el.carHudName.textContent = carName;
    if (this.el.camBadge) this.el.camBadge.textContent = camName;
    if (this.el.lightBadge) this.el.lightBadge.classList.toggle('on', headlightsOn);

    const hh = String(Math.floor(timeOfDay) % 24).padStart(2, '0');
    const mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');
    if (this.el.clockLabel) this.el.clockLabel.textContent = `${hh}:${mm}`;
    const timeSlider = document.getElementById('timeSlider');
    if (timeSlider && document.activeElement !== timeSlider) {
      timeSlider.value = timeOfDay.toFixed(1);
    }
    if (this.el.weatherLabel && WEATHER_MODES[weatherMode]) {
      this.el.weatherLabel.textContent = `${WEATHER_MODES[weatherMode].icon} ${WEATHER_MODES[weatherMode].label}`;
    }
    if (this.el.fpsBadge && typeof fps === 'number') {
      this.el.fpsBadge.textContent = `${Math.round(fps)} FPS`;
    }
  }

  renderMaps(playerPos, heading, trafficCars) {
    if (this.miniCtx) {
      this.drawMap(this.miniCtx, this.el.minimapCanvas.width, this.el.minimapCanvas.height, playerPos, heading, trafficCars, true);
    }
    if (this.mapOpen && this.mapCtx) {
      this.drawMap(this.mapCtx, this.el.worldMapCanvas.width, this.el.worldMapCanvas.height, playerPos, heading, trafficCars, false);
    }
  }

  drawMap(ctx, w, h, playerPos, heading, trafficCars, centered) {
    ctx.fillStyle = '#07111d';
    ctx.fillRect(0, 0, w, h);

    const scale = centered ? 0.56 : Math.min(w, h) / 680;
    const toScreen = (wx, wz) => {
      if (centered) {
        return [w / 2 + (wx - playerPos.x) * scale, h / 2 + (wz - playerPos.z) * scale];
      }
      return [w / 2 + wx * scale, h / 2 + (wz - 50) * scale];
    };

    // Canal water band
    const [, cy1] = toScreen(0, CANAL.zStart);
    const [, cy2] = toScreen(0, CANAL.zEnd);
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, cy1, w, cy2 - cy1);

    // City road grid
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(4, 16 * scale);
    for (const rc of ROAD_CENTERS) {
      const [rx1, ry1] = toScreen(rc, -245);
      const [rx2, ry2] = toScreen(rc, 245);
      ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();

      const [hx1, hy1] = toScreen(-245, rc);
      const [hx2, hy2] = toScreen(245, rc);
      ctx.beginPath(); ctx.moveTo(hx1, hy1); ctx.lineTo(hx2, hy2); ctx.stroke();
    }

    // Bridges + South Coastal Blvd
    for (const bx of CANAL.bridgeXs) {
      const [bx1, by1] = toScreen(bx, CANAL.zStart - 30);
      const [bx2, by2] = toScreen(bx, CANAL.southRoadZ);
      ctx.beginPath(); ctx.moveTo(bx1, by1); ctx.lineTo(bx2, by2); ctx.stroke();
    }
    const [sx1, sy1] = toScreen(-270, CANAL.southRoadZ);
    const [sx2, sy2] = toScreen(270, CANAL.southRoadZ);
    ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();

    // Landmarks
    LANDMARKS.forEach((lm) => {
      const [lx, ly] = toScreen(lm.x, lm.z);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, centered ? 4 : 6, 0, Math.PI * 2);
      ctx.fill();
      if (!centered) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText(lm.name, lx + 9, ly + 4);
      }
    });

    // Burj Khalifa special golden star
    const [bkx, bky] = toScreen(52.5, -52.5);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(bkx, bky, centered ? 5 : 8, 0, Math.PI * 2);
    ctx.fill();

    // AI traffic dots
    ctx.fillStyle = '#94a3b8';
    for (const tc of trafficCars) {
      const [tx, ty] = toScreen(tc.x, tc.z);
      ctx.fillRect(tx - 1.5, ty - 1.5, 3, 3);
    }

    // Player directional arrow
    const [px, py] = toScreen(playerPos.x, playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
