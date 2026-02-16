/* ============================================
   WAVE LAB SIMULATION
   Day 2: Wave Anatomy - Amplitude & Wavelength
   Interactive animated sine wave with labeled parts,
   compare mode, and projector-readable annotations.
   ============================================ */

class WaveLabSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Wave parameters
    this.amplitude = 80;
    this.wavelength = 200;
    this.phase = 0;
    this.speed = 60; // pixels of phase-scroll per second

    // Ghost wave (comparison overlay)
    this.ghostWave = null; // { amplitude, wavelength } or null
    this.comparing = false;

    // Display dimensions (CSS pixels)
    this.width = 0;
    this.height = 0;
    this.dpr = window.devicePixelRatio || 1;

    // Colors
    this.colors = {
      wave: '#00e5ff',
      ghost: 'rgba(0, 229, 255, 0.3)',
      label: '#ffffff',
      measurement: '#ffab40',
      rest: 'rgba(255, 255, 255, 0.25)',
      crest: '#00e5ff',
      trough: '#b388ff',
      bg: 'rgba(0, 0, 0, 0)'
    };

    // Activity state
    this.isActive = true;
    this.animationId = null;
    this.lastTimestamp = null;

    // Bind controls
    this.ampSlider = document.getElementById('amp-slider');
    this.wlSlider = document.getElementById('wl-slider');
    this.ampValue = document.getElementById('amp-value');
    this.wlValue = document.getElementById('wl-value');
    this.compareBtn = document.getElementById('compare-btn');
    this.resetBtn = document.getElementById('reset-btn');

    this.setupControls();
    this.resize();
    this.start();

    // ResizeObserver for auto-resize on parent changes
    this._resizeObserver = null;
    const parent = this.canvas.parentElement;
    if (parent && typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this._resizeObserver.observe(parent);
    }

    // Also listen for window resize as fallback (covers the deferred resize event)
    this._resizeHandler = () => this.resize();
    window.addEventListener('resize', this._resizeHandler);
  }

  /* ---------- Control Binding ---------- */

  setupControls() {
    if (this.ampSlider) {
      this.ampSlider.addEventListener('input', () => {
        this.amplitude = parseInt(this.ampSlider.value, 10);
        if (this.ampValue) this.ampValue.textContent = this.amplitude;
      });
    }

    if (this.wlSlider) {
      this.wlSlider.addEventListener('input', () => {
        this.wavelength = parseInt(this.wlSlider.value, 10);
        if (this.wlValue) this.wlValue.textContent = this.wavelength;
      });
    }

    if (this.compareBtn) {
      this.compareBtn.addEventListener('click', () => this.toggleCompare());
    }

    if (this.resetBtn) {
      this.resetBtn.addEventListener('click', () => this.resetComparison());
    }
  }

  /* ---------- Compare Mode ---------- */

  toggleCompare() {
    if (!this.comparing) {
      // Freeze current wave as ghost
      this.ghostWave = {
        amplitude: this.amplitude,
        wavelength: this.wavelength
      };
      this.comparing = true;
      if (this.compareBtn) {
        this.compareBtn.textContent = 'Comparing...';
        this.compareBtn.style.background = 'rgba(0,229,255,0.2)';
        this.compareBtn.style.borderColor = '#00e5ff';
        this.compareBtn.style.color = '#00e5ff';
      }
    }
  }

  resetComparison() {
    this.ghostWave = null;
    this.comparing = false;
    if (this.compareBtn) {
      this.compareBtn.textContent = 'Compare';
      this.compareBtn.style.background = '';
      this.compareBtn.style.borderColor = '';
      this.compareBtn.style.color = '';
    }
  }

  /* ---------- Sizing ---------- */

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    // Null guard: fall back to 600x300 if parent has zero dimensions
    this.width = rect.width > 0 ? rect.width : 600;
    this.height = rect.height > 0 ? rect.height : 300;

    this.dpr = window.devicePixelRatio || 1;

    // Set canvas resolution for high-DPI
    this.canvas.width = this.width * this.dpr;
    this.canvas.height = this.height * this.dpr;
    this.canvas.style.width = this.width + 'px';
    this.canvas.style.height = this.height + 'px';
  }

  /* ---------- Activate / Deactivate ---------- */

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = null;
    this.start();
  }

  deactivate() {
    this.isActive = false;
    this.stop();
  }

  /* ---------- Animation Loop ---------- */

  start() {
    if (this.animationId) return;
    this.lastTimestamp = null;
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.lastTimestamp = null;
  }

  animate(timestamp) {
    if (!this.isActive) {
      this.animationId = null;
      return;
    }

    // Delta-time calculation
    if (this.lastTimestamp === null) {
      this.lastTimestamp = timestamp;
    }
    const dt = (timestamp - this.lastTimestamp) / 1000; // seconds
    this.lastTimestamp = timestamp;

    // Advance phase based on speed and delta-time (capped to avoid jumps)
    const cappedDt = Math.min(dt, 0.1);
    this.phase += this.speed * cappedDt * (2 * Math.PI / this.wavelength);

    this.draw();
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));
  }

  /* ---------- Wave Y Calculation ---------- */

  waveY(x, amplitude, wavelength, centerY) {
    const frequency = (2 * Math.PI) / wavelength;
    return centerY - amplitude * Math.sin(frequency * x + this.phase);
  }

  /* ---------- Main Draw ---------- */

  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const centerY = h / 2;

    // Scale for high-DPI
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Clear canvas
    ctx.clearRect(0, 0, w, h);

    // Draw rest position (dashed line)
    this.drawRestLine(ctx, w, centerY);

    // Draw ghost wave if comparing
    if (this.ghostWave) {
      this.drawWaveLine(ctx, w, centerY, this.ghostWave.amplitude, this.ghostWave.wavelength, this.colors.ghost, 3);
    }

    // Draw main wave
    this.drawWaveLine(ctx, w, centerY, this.amplitude, this.wavelength, this.colors.wave, 3.5);

    // Draw labels and measurements on the main wave
    this.drawLabels(ctx, w, centerY, this.amplitude, this.wavelength);

    // Draw comparison legend if comparing
    if (this.ghostWave) {
      this.drawGhostLabels(ctx, w, centerY);
    }

    ctx.restore();
  }

  /* ---------- Rest Position Line ---------- */

  drawRestLine(ctx, w, centerY) {
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = this.colors.rest;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(w, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Rest Position', w - 10, centerY - 8);
    ctx.restore();
  }

  /* ---------- Wave Line ---------- */

  drawWaveLine(ctx, w, centerY, amplitude, wavelength, color, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    for (let x = 0; x <= w; x += 1) {
      const y = this.waveY(x, amplitude, wavelength, centerY);
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- Labels & Measurement Arrows ---------- */

  drawLabels(ctx, w, centerY, amplitude, wavelength) {
    // Find the first crest and trough within visible area
    const freq = (2 * Math.PI) / wavelength;
    let crestX = null;
    let crestX2 = null;
    let troughX = null;

    // Search for first crest in visible range (sin = 1 at PI/2)
    for (let k = -20; k < 20; k++) {
      const x = (Math.PI / 2 - this.phase + 2 * Math.PI * k) / freq;
      if (x >= 40 && x <= w - 180 && crestX === null) {
        crestX = x;
      } else if (x > (crestX || 0) + wavelength * 0.5 && x <= w - 40 && crestX !== null && crestX2 === null) {
        crestX2 = x;
      }
    }

    // Search for first trough in visible range (sin = -1 at 3PI/2)
    for (let k = -20; k < 20; k++) {
      const x = (3 * Math.PI / 2 - this.phase + 2 * Math.PI * k) / freq;
      if (x >= 40 && x <= w - 40 && troughX === null) {
        troughX = x;
      }
    }

    // Draw CREST label (cyan dot at peak)
    if (crestX !== null) {
      const crestY = centerY - amplitude;
      this.drawPointLabel(ctx, crestX, crestY, 'CREST', this.colors.crest, -1);
    }

    // Draw TROUGH label (purple dot at valley)
    if (troughX !== null) {
      const troughY = centerY + amplitude;
      this.drawPointLabel(ctx, troughX, troughY, 'TROUGH', this.colors.trough, 1);
    }

    // Draw AMPLITUDE measurement arrow (orange, double-headed vertical)
    if (crestX !== null) {
      const arrowX = crestX + 50;
      const drawX = Math.min(arrowX, w - 100);
      this.drawAmplitudeArrow(ctx, drawX, centerY, centerY - amplitude, amplitude);
    }

    // Draw WAVELENGTH measurement arrow (orange, double-headed horizontal between crests)
    if (crestX !== null && crestX2 !== null) {
      const arrowY = centerY - amplitude - 30;
      this.drawWavelengthArrow(ctx, crestX, crestX2, arrowY, wavelength);
    }
  }

  /* ---------- Point Label (Crest/Trough) ---------- */

  drawPointLabel(ctx, x, y, text, color, direction) {
    // direction: -1 = above, 1 = below
    const lineEndY = y + direction * 18;

    ctx.save();

    // Dot on the wave
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Small line from dot to label
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + direction * 6);
    ctx.lineTo(x, lineEndY);
    ctx.stroke();

    // Background pill for text
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    const textWidth = ctx.measureText(text).width;
    const pillW = textWidth + 18;
    const pillH = 24;
    const pillX = x - pillW / 2;
    const pillY = lineEndY + (direction === -1 ? -pillH - 2 : 4);

    ctx.fillStyle = color === this.colors.crest
      ? 'rgba(0, 229, 255, 0.15)'
      : 'rgba(179, 136, 255, 0.15)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();

    // Text
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, pillY + pillH / 2);

    ctx.restore();
  }

  /* ---------- Amplitude Arrow (vertical, double-headed, filled) ---------- */

  drawAmplitudeArrow(ctx, x, restY, crestY, amplitude) {
    ctx.save();
    const color = this.colors.measurement;

    // Vertical line
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, restY);
    ctx.lineTo(x, crestY);
    ctx.stroke();

    // Filled arrowheads
    this.drawArrowhead(ctx, x, crestY, 'up', color);
    this.drawArrowhead(ctx, x, restY, 'down', color);

    // Label background pill
    const labelText = 'Amplitude: ' + amplitude + 'px';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(labelText).width;
    const midY = (restY + crestY) / 2;
    const pillW = textW + 16;
    const pillH = 22;
    const pillX = x + 10;
    const pillY = midY - pillH / 2;

    ctx.fillStyle = 'rgba(255, 171, 64, 0.12)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, pillX + 8, midY);

    ctx.restore();
  }

  /* ---------- Wavelength Arrow (horizontal, double-headed, filled) ---------- */

  drawWavelengthArrow(ctx, x1, x2, y, wavelength) {
    ctx.save();
    const color = this.colors.measurement;

    // Horizontal line
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();

    // Filled arrowheads
    this.drawArrowhead(ctx, x1, y, 'left', color);
    this.drawArrowhead(ctx, x2, y, 'right', color);

    // Small vertical tick lines connecting to the crests
    ctx.strokeStyle = 'rgba(255, 171, 64, 0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1, y + 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y);
    ctx.lineTo(x2, y + 30);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label pill
    const labelText = 'Wavelength: ' + wavelength + 'px';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(labelText).width;
    const midX = (x1 + x2) / 2;
    const pillW = textW + 16;
    const pillH = 22;

    ctx.fillStyle = 'rgba(255, 171, 64, 0.12)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    this.roundRect(ctx, midX - pillW / 2, y - pillH - 6, pillW, pillH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, midX, y - pillH / 2 - 6);

    ctx.restore();
  }

  /* ---------- Filled Arrowhead ---------- */

  drawArrowhead(ctx, x, y, direction, color) {
    const size = 8;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    switch (direction) {
      case 'up':
        ctx.moveTo(x, y);
        ctx.lineTo(x - size, y + size);
        ctx.lineTo(x + size, y + size);
        break;
      case 'down':
        ctx.moveTo(x, y);
        ctx.lineTo(x - size, y - size);
        ctx.lineTo(x + size, y - size);
        break;
      case 'left':
        ctx.moveTo(x, y);
        ctx.lineTo(x + size, y - size);
        ctx.lineTo(x + size, y + size);
        break;
      case 'right':
        ctx.moveTo(x, y);
        ctx.lineTo(x - size, y - size);
        ctx.lineTo(x - size, y + size);
        break;
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- Ghost Wave Comparison Legend ---------- */

  drawGhostLabels(ctx, w, centerY) {
    ctx.save();
    const lx = 14;
    const ly = 18;

    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.roundRect(ctx, lx, ly, 260, 60, 8);
    ctx.fill();

    // Ghost wave legend line
    ctx.strokeStyle = this.colors.ghost;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx + 12, ly + 20);
    ctx.lineTo(lx + 50, ly + 20);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Ghost: A=' + this.ghostWave.amplitude + ', WL=' + this.ghostWave.wavelength, lx + 58, ly + 20);

    // Active wave legend line
    ctx.strokeStyle = this.colors.wave;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lx + 12, ly + 42);
    ctx.lineTo(lx + 50, ly + 42);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Active: A=' + this.amplitude + ', WL=' + this.wavelength, lx + 58, ly + 42);

    ctx.restore();
  }

  /* ---------- Rounded Rectangle Helper ---------- */

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* ---------- Cleanup ---------- */

  destroy() {
    this.isActive = false;
    this.stop();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    window.removeEventListener('resize', this._resizeHandler);
  }
}
