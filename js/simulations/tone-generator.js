/* ============================================
   TONE GENERATOR SIMULATION
   Day 4: Pitch & Volume
   Sound & Light Waves - Teacher Presentation
   ============================================ */

class ToneGeneratorSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.ctx = null;
    this.width = 0;
    this.height = 0;

    // Audio state
    this.audioCtx = null;
    this.oscillator = null;
    this.gainNode = null;
    this.isPlaying = false;

    // Parameters
    this.frequency = 440;   // Hz
    this.volume = 0.5;      // 0-1 range

    // Animation
    this.animFrame = null;
    this.phase = 0;
    this.time = 0;
    this.lastTimestamp = 0;

    // Active flag
    this.isActive = false;

    // ResizeObserver
    this._resizeObserver = null;

    // Initialize canvas
    this.setupCanvas();

    // Set up ResizeObserver on parent
    this._setupResizeObserver();

    // Activate and start
    this.activate();
  }

  /* ---------- Lifecycle ---------- */
  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = 0;
    this.animate();
  }

  deactivate() {
    this.isActive = false;
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    this.stopAudio();
  }

  destroy() {
    this.deactivate();

    // Close AudioContext
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch (e) {}
      this.audioCtx = null;
    }

    // Disconnect ResizeObserver
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /* ---------- ResizeObserver ---------- */
  _setupResizeObserver() {
    const parent = this.canvas.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') {
      // Fallback to window resize
      this._resizeHandler = () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => this.setupCanvas(), 200);
      };
      window.addEventListener('resize', this._resizeHandler);
      return;
    }

    this._resizeObserver = new ResizeObserver((entries) => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => this.setupCanvas(), 100);
    });
    this._resizeObserver.observe(parent);
  }

  /* ---------- Canvas Setup ---------- */
  setupCanvas() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    // Zero-dimension guard
    if (w < 1 || h < 1) return;

    const dpr = window.devicePixelRatio || 1;
    this.width = w;
    this.height = h;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx = this.canvas.getContext('2d');
    this.ctx.scale(dpr, dpr);
  }

  /* ---------- Audio Controls ---------- */
  _initAudioContext() {
    // Create AudioContext on first user interaction (Chrome autoplay policy)
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  startAudio() {
    this._initAudioContext();

    // Create oscillator
    this.oscillator = this.audioCtx.createOscillator();
    this.oscillator.type = 'sine';
    this.oscillator.frequency.setValueAtTime(this.frequency, this.audioCtx.currentTime);

    // Create gain node for volume control (max 0.3 for safety)
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.setValueAtTime(0, this.audioCtx.currentTime);
    // Fade in to avoid pop
    this.gainNode.gain.setTargetAtTime(this.volume * 0.3, this.audioCtx.currentTime, 0.02);

    // Connect: oscillator -> gain -> speakers
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);

    // Start the oscillator
    this.oscillator.start();
    this.isPlaying = true;
  }

  stopAudio() {
    if (this.oscillator) {
      try {
        // Fade out to avoid click/pop
        if (this.gainNode && this.audioCtx) {
          this.gainNode.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.015);
        }
        // Stop after fade completes
        const osc = this.oscillator;
        setTimeout(() => {
          try {
            osc.stop();
            osc.disconnect();
          } catch (e) {
            // Already stopped
          }
        }, 60);
      } catch (e) {
        // Already stopped
      }
      this.oscillator = null;
    }
    this.isPlaying = false;
  }

  toggle() {
    if (this.isPlaying) {
      this.stopAudio();
    } else {
      this.startAudio();
    }
  }

  setFrequency(freq) {
    this.frequency = freq;
    if (this.oscillator && this.audioCtx) {
      // Smooth frequency transition
      this.oscillator.frequency.setTargetAtTime(freq, this.audioCtx.currentTime, 0.01);
    }
  }

  setVolume(vol) {
    this.volume = vol;
    if (this.gainNode && this.audioCtx) {
      // Smooth gain transition, max 0.3 for safety
      this.gainNode.gain.setTargetAtTime(vol * 0.3, this.audioCtx.currentTime, 0.01);
    }
  }

  /* ---------- Pitch Description ---------- */
  getPitchLabel() {
    if (this.frequency < 300) return { text: 'Low pitch', color: '#b388ff' };
    if (this.frequency <= 800) return { text: 'Medium pitch', color: '#4fc3f7' };
    return { text: 'High pitch', color: '#ffab40' };
  }

  /* ---------- Animation Loop (delta-time) ---------- */
  animate(timestamp) {
    if (!this.isActive) return;

    // Delta time calculation
    if (!timestamp) timestamp = performance.now();
    const dt = this.lastTimestamp ? (timestamp - this.lastTimestamp) / 1000 : 0.016;
    this.lastTimestamp = timestamp;

    // Cap delta time to avoid huge jumps (e.g. when tab is backgrounded)
    const cappedDt = Math.min(dt, 0.05);

    this.time += cappedDt;
    this.draw(cappedDt);
    this.animFrame = requestAnimationFrame((ts) => this.animate(ts));
  }

  /* ---------- Drawing ---------- */
  draw(dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (!ctx || w === 0 || h === 0) return;

    // Clear canvas
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = 'rgba(10, 15, 30, 0.95)';
    ctx.fillRect(0, 0, w, h);

    // Draw subtle grid
    this.drawGrid(ctx, w, h);

    // Draw center rest line (dashed white at 15% opacity)
    const centerY = h * 0.5;
    ctx.beginPath();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.moveTo(0, centerY);
    ctx.lineTo(w, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw the sine wave
    this.drawWave(ctx, w, h, centerY, dt);

    // Draw on-canvas labels
    this.drawLabels(ctx, w, h);
  }

  drawGrid(ctx, w, h) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;

    // Horizontal grid lines
    const hLines = 8;
    for (let i = 1; i < hLines; i++) {
      const y = (h / hLines) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Vertical grid lines
    const vLines = 16;
    for (let i = 1; i < vLines; i++) {
      const x = (w / vLines) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  drawWave(ctx, w, h, centerY, dt) {
    // Wave compression: low freq (~100 Hz) = ~2 waves, high freq (~2000 Hz) = ~20 waves
    const minWaves = 2;
    const maxWaves = 20;
    const freqRatio = Math.max(0, Math.min(1, (this.frequency - 100) / (2000 - 100)));
    const numWaves = minWaves + (maxWaves - minWaves) * freqRatio;

    // Wave height scales with volume: max ~38% of canvas height
    const maxAmplitude = h * 0.38;
    const amplitude = maxAmplitude * this.volume;

    // Phase scrolls based on frequency (delta-time based) - drastically slowed for visualization
    this.phase += this.frequency * dt * 0.015;

    // Helper to compute Y for a given X
    const getY = (x) => {
      const t = x / w;
      return centerY + Math.sin((t * numWaves * Math.PI * 2) - this.phase) * amplitude;
    };

    // --- Outer glow layer ---
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.15)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let x = 0; x <= w; x++) {
      const y = getY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // --- Inner glow layer ---
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let x = 0; x <= w; x++) {
      const y = getY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // --- Main wave line ---
    ctx.beginPath();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let x = 0; x <= w; x++) {
      const y = getY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // --- Amplitude marker ---
    if (this.volume > 0.05) {
      const peakWaveIndex = Math.round(numWaves / 2);
      const peakX = (peakWaveIndex / numWaves) * w - (this.phase / (Math.PI * 2)) * (w / numWaves);
      const normalizedPeakX = ((peakX % w) + w) % w;

      if (normalizedPeakX > 50 && normalizedPeakX < w - 50) {
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255, 171, 64, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.moveTo(normalizedPeakX, centerY);
        ctx.lineTo(normalizedPeakX, centerY - amplitude);
        ctx.stroke();
        ctx.setLineDash([]);

        if (amplitude > 20) {
          ctx.fillStyle = 'rgba(255, 171, 64, 0.7)';
          ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('amplitude', normalizedPeakX + 6, centerY - amplitude / 2);
        }
      }
    }
  }

  drawLabels(ctx, w, h) {
    const padding = 20;

    // --- Frequency display (top-left, orange monospace 28px) ---
    ctx.fillStyle = '#ffab40';
    ctx.font = '700 28px "Cascadia Code", "Fira Code", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(this.frequency + ' Hz', padding, padding);

    // --- Pitch description (below frequency, color-coded) ---
    const pitch = this.getPitchLabel();
    ctx.fillStyle = pitch.color;
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(pitch.text, padding, padding + 36);

    // --- Playing/Stopped indicator (top-right) ---
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';

    if (this.isPlaying) {
      ctx.fillStyle = '#69f0ae';
      ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PLAYING', w - padding, padding);

      // Animated pulsing dot
      const dotAlpha = 0.5 + 0.5 * Math.sin(this.time * 6);
      ctx.beginPath();
      ctx.fillStyle = 'rgba(105, 240, 174, ' + dotAlpha + ')';
      ctx.arc(w - padding - 75, padding + 8, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('STOPPED', w - padding, padding);
    }

    // --- Volume readout (top-right, below status) ---
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('Vol: ' + Math.round(this.volume * 100) + '%', w - padding, padding + 26);

    // --- Bottom contextual hint ---
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.font = '400 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    if (this.frequency < 300) {
      ctx.fillText('Fewer waves per second = lower pitch', w / 2, h - 12);
    } else if (this.frequency > 800) {
      ctx.fillText('More waves per second = higher pitch', w / 2, h - 12);
    } else {
      ctx.fillText('Adjust frequency and volume to see and hear the difference!', w / 2, h - 12);
    }
  }
}
