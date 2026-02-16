/* ============================================
   SOUND PARTICLE SIMULATOR
   Day 3: Sound Waves — Vibrations & Medium
   Interactive longitudinal wave visualization

   Features:
   - 8-row x 18-col particle grid
   - Red vibrating source on left
   - Compression/rarefaction zone highlights
   - Floating zone labels
   - Remove Air / Add Air toggle
   - 5-level speed slider
   - Orange wave direction arrow
   - Delta-time animation loop
   - ResizeObserver + activate/deactivate
   ============================================ */

class SoundParticlesSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // --- State ---
    this.isRunning = false;       // Wave animation active
    this.isActive = false;        // Whether sim is on the visible slide
    this.hasAir = true;           // Particles visible / medium present
    this.airOpacity = 1.0;        // For fade transitions
    this.targetAirOpacity = 1.0;
    this.time = 0;                // Animation time accumulator
    this.speedMultiplier = 1.0;   // Controlled by slider (0.3 - 2.5)
    this.animFrameId = null;

    // --- Layout (set in resize) ---
    this.width = 0;
    this.height = 0;
    this.particles = [];          // Array of { baseX, baseY, x, y }
    this.sourceX = 0;
    this.sourceY = 0;
    this.sourceW = 0;
    this.sourceH = 0;
    this.sourceOffset = 0;        // Current oscillation offset of source

    // --- Visual constants ---
    this.particleRadius = 6;
    this.particleColor = '#4fc3f7';
    this.sourceColor = '#ff5252';
    this.noMediumTextOpacity = 0;
    this.targetNoMediumTextOpacity = 0;

    // --- Label smoothing ---
    this.compressionX = 0;
    this.rarefactionX = 0;
    this.targetCompressionX = 0;
    this.targetRarefactionX = 0;

    // --- Wave parameters ---
    this.waveAmplitude = 22;       // Max displacement of particles (px)
    this.waveFrequency = 0.015;    // Spatial frequency
    this.waveSpeed = 2.0;          // Temporal speed

    // --- Particle grid config ---
    this.rows = 8;
    this.cols = 18;

    // --- Setup ---
    this.setupDOM();
    this.resize();
    this.buildParticles();

    // Resize observer on canvas parent
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
      this.buildParticles();
    });
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    // Bind the loop
    this.lastTimestamp = 0;
    this._boundLoop = this.loop.bind(this);

    // Start active
    this.activate();
  }

  /* ---------- DOM Wiring ---------- */
  setupDOM() {
    // Toggle (Start / Stop)
    this.toggleBtn = document.getElementById('sim-toggle-btn');
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => this.toggleWave());
    }

    // Remove Air
    this.removeAirBtn = document.getElementById('sim-remove-air-btn');
    if (this.removeAirBtn) {
      this.removeAirBtn.addEventListener('click', () => this.removeAir());
    }

    // Add Air Back
    this.addAirBtn = document.getElementById('sim-add-air-btn');
    if (this.addAirBtn) {
      this.addAirBtn.addEventListener('click', () => this.addAir());
    }

    // Speed slider
    this.speedSlider = document.getElementById('sim-speed-slider');
    this.speedValue = document.getElementById('speed-value');
    if (this.speedSlider) {
      this.speedSlider.addEventListener('input', () => this.updateSpeed());
      this.updateSpeed(); // set initial
    }
  }

  /* ---------- Resize / Hi-DPI ---------- */
  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;

    const parent = this.canvas.parentElement;
    const rect = parent.getBoundingClientRect();

    // Zero-dimension guard
    if (rect.width < 1 || rect.height < 1) return;

    const dpr = window.devicePixelRatio || 1;

    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);

    // Source rectangle dimensions
    this.sourceW = 20;
    this.sourceH = this.height * 0.6;
    this.sourceX = 50;
    this.sourceY = (this.height - this.sourceH) / 2;
  }

  /* ---------- Build Particle Grid ---------- */
  buildParticles() {
    this.particles = [];

    if (this.width < 1 || this.height < 1) return;

    // Compute grid area: right of source, with padding
    const gridLeft = this.sourceX + this.sourceW + 40;
    const gridRight = this.width - 40;
    const gridTop = 40;
    const gridBottom = this.height - 40;

    const gridW = gridRight - gridLeft;
    const gridH = gridBottom - gridTop;

    if (gridW < 10 || gridH < 10) return;

    const idealSpacingX = gridW / (this.cols + 1);
    const idealSpacingY = gridH / (this.rows + 1);

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const baseX = gridLeft + (col + 1) * idealSpacingX;
        const baseY = gridTop + (row + 1) * idealSpacingY;
        this.particles.push({
          baseX: baseX,
          baseY: baseY,
          x: baseX,
          y: baseY
        });
      }
    }
  }

  /* ---------- Activate / Deactivate ---------- */
  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = 0;
    this.animFrameId = requestAnimationFrame(this._boundLoop);
  }

  deactivate() {
    this.isActive = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  /* ---------- Controls ---------- */
  toggleWave() {
    this.isRunning = !this.isRunning;
    if (this.toggleBtn) {
      this.toggleBtn.textContent = this.isRunning ? 'Stop Wave' : 'Start Wave';
    }
  }

  removeAir() {
    this.hasAir = false;
    this.targetAirOpacity = 0;
    this.targetNoMediumTextOpacity = 1;
    if (this.removeAirBtn) this.removeAirBtn.style.display = 'none';
    if (this.addAirBtn) this.addAirBtn.style.display = 'inline-flex';
  }

  addAir() {
    this.hasAir = true;
    this.targetAirOpacity = 1;
    this.targetNoMediumTextOpacity = 0;
    if (this.removeAirBtn) this.removeAirBtn.style.display = 'inline-flex';
    if (this.addAirBtn) this.addAirBtn.style.display = 'none';
  }

  updateSpeed() {
    if (!this.speedSlider || !this.speedValue) return;
    const val = parseInt(this.speedSlider.value);
    const labels = ['Very Slow', 'Slow', 'Medium', 'Fast', 'Very Fast'];
    const multipliers = [0.3, 0.6, 1.0, 1.6, 2.5];
    this.speedValue.textContent = labels[val - 1];
    this.speedMultiplier = multipliers[val - 1];
  }

  /* ---------- Main Loop (delta-time based) ---------- */
  loop(timestamp) {
    if (!this.isActive) return;

    // Delta time in seconds, capped at 50ms to prevent spiral
    const dt = this.lastTimestamp === 0
      ? 0.016
      : Math.min((timestamp - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.draw();

    this.animFrameId = requestAnimationFrame(this._boundLoop);
  }

  /* ---------- Update ---------- */
  update(dt) {
    // Smooth opacity transitions
    const lerpRate = 1 - Math.pow(0.02, dt);
    this.airOpacity += (this.targetAirOpacity - this.airOpacity) * lerpRate;
    this.noMediumTextOpacity += (this.targetNoMediumTextOpacity - this.noMediumTextOpacity) * lerpRate;

    // Snap near-zero/near-one to avoid floating point drift
    if (Math.abs(this.airOpacity - this.targetAirOpacity) < 0.005) {
      this.airOpacity = this.targetAirOpacity;
    }
    if (Math.abs(this.noMediumTextOpacity - this.targetNoMediumTextOpacity) < 0.005) {
      this.noMediumTextOpacity = this.targetNoMediumTextOpacity;
    }

    // Smooth label positions
    const labelLerpRate = 1 - Math.pow(0.05, dt);
    this.compressionX += (this.targetCompressionX - this.compressionX) * labelLerpRate;
    this.rarefactionX += (this.targetRarefactionX - this.rarefactionX) * labelLerpRate;

    if (!this.isRunning) {
      // Gently return particles to rest positions when stopped
      const restRate = 1 - Math.pow(0.001, dt);
      for (const p of this.particles) {
        p.x += (p.baseX - p.x) * restRate;
        p.y += (p.baseY - p.y) * restRate;
      }
      // Return source to center
      this.sourceOffset += (0 - this.sourceOffset) * restRate;
      return;
    }

    // Advance time (normalized to ~60fps speed units using dt)
    this.time += dt * 60 * this.speedMultiplier;

    // Source oscillation (always oscillates when running, even without air)
    this.sourceOffset = Math.sin(this.time * 0.08) * this.waveAmplitude;

    // Update particles
    if (this.airOpacity > 0.01) {
      for (const p of this.particles) {
        // Distance from source determines phase
        const distFromSource = p.baseX - (this.sourceX + this.sourceW);

        // Longitudinal displacement: particles shift along X
        const phase = this.time * 0.08 - distFromSource * this.waveFrequency;
        const displacement = Math.sin(phase) * this.waveAmplitude;

        // Blend between rest and displaced based on air opacity
        const effectiveDisplacement = displacement * this.airOpacity;
        p.x = p.baseX + effectiveDisplacement;
        p.y = p.baseY; // No vertical motion (longitudinal wave)
      }
    } else {
      // No air: particles stay at rest (they're invisible anyway)
      for (const p of this.particles) {
        p.x = p.baseX;
        p.y = p.baseY;
      }
    }
  }

  /* ---------- Draw ---------- */
  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (w < 1 || h < 1) return;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#0a1222';
    ctx.fillRect(0, 0, w, h);

    // Draw subtle grid lines for reference
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.04)';
    ctx.lineWidth = 1;
    for (let x = 60; x < w; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Draw compression/rarefaction zone highlights (only when running with air)
    if (this.isRunning && this.airOpacity > 0.3) {
      this.drawZoneHighlights(ctx, w, h);
    }

    // Draw particles
    if (this.airOpacity > 0.01) {
      this.drawParticles(ctx);
    }

    // Draw vibrating source
    this.drawSource(ctx);

    // Draw "wave direction" arrow
    this.drawWaveArrow(ctx, w, h);

    // Draw floating labels (disabled per user request)
    // if (this.isRunning && this.airOpacity > 0.3) {
    //   this.drawLabels(ctx, w, h);
    // }

    // "No medium = No sound!" overlay text
    if (this.noMediumTextOpacity > 0.01) {
      this.drawNoMediumText(ctx, w, h);
    }
  }

  /* ---------- Draw Sub-methods ---------- */

  drawSource(ctx) {
    // Source always oscillates when running (even without air)
    const x = this.sourceX + (this.isRunning ? this.sourceOffset : this.sourceOffset);
    const y = this.sourceY;
    const sw = this.sourceW;
    const sh = this.sourceH;

    // Glow
    ctx.shadowColor = '#ff5252';
    ctx.shadowBlur = this.isRunning ? 20 : 8;

    // Main body
    ctx.fillStyle = this.sourceColor;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, 6);
    ctx.fill();

    // Gradient overlay for 3D look
    const grad = ctx.createLinearGradient(x, y, x + sw, y);
    grad.addColorStop(0, 'rgba(255, 130, 130, 0.4)');
    grad.addColorStop(1, 'rgba(255, 82, 82, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, sw, sh, 6);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Vertical label
    ctx.save();
    ctx.translate(x + sw / 2, y + sh / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIBRATING SOURCE', 0, 0);
    ctx.restore();
  }

  drawParticles(ctx) {
    const opacity = this.airOpacity;
    const r = this.particleRadius;

    for (const p of this.particles) {
      // Determine how "compressed" this particle is
      const distFromSource = p.baseX - (this.sourceX + this.sourceW);
      let density = 0;
      if (this.isRunning && opacity > 0.3) {
        const phase = this.time * 0.08 - distFromSource * this.waveFrequency;
        // cos gives density: positive = compression, negative = rarefaction
        density = Math.cos(phase);
      }

      // Color intensity varies with compression
      let fillColor;
      if (density > 0.2) {
        // Compression: brighter, slightly larger
        const intensity = density;
        fillColor = 'rgba(79, 195, 247, ' + ((0.7 + 0.3 * intensity) * opacity) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + intensity * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();

        // Glow for highly compressed particles
        if (intensity > 0.5) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(79, 195, 247, ' + (0.15 * intensity * opacity) + ')';
          ctx.fill();
        }
      } else if (density < -0.2) {
        // Rarefaction: dimmer, slightly smaller
        const intensity = -density;
        fillColor = 'rgba(79, 195, 247, ' + ((0.4 - 0.15 * intensity) * opacity) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(r - intensity * 1.0, 2), 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();
      } else {
        // Neutral
        fillColor = 'rgba(79, 195, 247, ' + (0.65 * opacity) + ')';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = fillColor;
        ctx.fill();
      }
    }
  }

  drawZoneHighlights(ctx, w, h) {
    // Draw compression (blue) and rarefaction (purple) background bands
    const gridLeft = this.sourceX + this.sourceW + 40;
    const gridRight = w - 40;

    for (let x = gridLeft; x < gridRight; x += 2) {
      const dist = x - (this.sourceX + this.sourceW);
      const phase = this.time * 0.08 - dist * this.waveFrequency;
      const density = Math.cos(phase);

      if (Math.abs(density) > 0.4) {
        const intensity = (Math.abs(density) - 0.4) / 0.6;
        if (density > 0) {
          // Compression band - blue
          ctx.fillStyle = 'rgba(79, 195, 247, ' + (0.06 * intensity * this.airOpacity) + ')';
        } else {
          // Rarefaction band - purple
          ctx.fillStyle = 'rgba(179, 136, 255, ' + (0.05 * intensity * this.airOpacity) + ')';
        }
        ctx.fillRect(x, 0, 3, h);
      }
    }
  }

  drawLabels(ctx, w, h) {
    const gridLeft = this.sourceX + this.sourceW + 40;
    const gridRight = w - 40;
    const labelYTop = 22;
    const labelYBottom = h - 18;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Find strongest compression and rarefaction zone positions
    let targetCompressionX = -1;
    let targetRarefactionX = -1;
    let bestCompression = 0;
    let bestRarefaction = 0;

    for (let x = gridLeft + 30; x < gridRight - 30; x += 5) {
      const dist = x - (this.sourceX + this.sourceW);
      const phase = this.time * 0.08 - dist * this.waveFrequency;
      const density = Math.cos(phase);

      if (density > bestCompression) {
        bestCompression = density;
        targetCompressionX = x;
      }
      if (density < bestRarefaction) {
        bestRarefaction = density;
        targetRarefactionX = x;
      }
    }

    // Update targets for smooth interpolation
    if (targetCompressionX > 0 && bestCompression > 0.5) {
      this.targetCompressionX = targetCompressionX;
    }
    if (targetRarefactionX > 0 && bestRarefaction < -0.5) {
      this.targetRarefactionX = targetRarefactionX;
    }

    const alpha = this.airOpacity;

    // COMPRESSION label (top) - use smoothed position
    if (this.compressionX > 0 && bestCompression > 0.5) {
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(79, 195, 247, ' + (0.9 * alpha) + ')';
      ctx.fillText('COMPRESSION', this.compressionX, labelYTop);

      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('\u2039\u2039 together \u203a\u203a', this.compressionX, labelYTop + 16);
    }

    // RAREFACTION label (bottom) - use smoothed position
    if (this.rarefactionX > 0 && bestRarefaction < -0.5) {
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(179, 136, 255, ' + (0.9 * alpha) + ')';
      ctx.fillText('RAREFACTION', this.rarefactionX, labelYBottom);

      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('\u203a\u203a apart \u2039\u2039', this.rarefactionX, labelYBottom - 16);
    }
  }

  drawWaveArrow(ctx, w, h) {
    // Orange arrow at bottom showing wave propagation direction
    const arrowY = h - 36;
    const arrowLeft = this.sourceX + this.sourceW + 20;
    const arrowRight = Math.min(arrowLeft + 130, w - 60);

    ctx.strokeStyle = 'rgba(255, 171, 64, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(arrowLeft, arrowY);
    ctx.lineTo(arrowRight, arrowY);
    // Arrowhead
    ctx.lineTo(arrowRight - 10, arrowY - 7);
    ctx.moveTo(arrowRight, arrowY);
    ctx.lineTo(arrowRight - 10, arrowY + 7);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 171, 64, 0.65)';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Wave direction \u2192', (arrowLeft + arrowRight) / 2, arrowY - 14);
  }

  drawNoMediumText(ctx, w, h) {
    const alpha = this.noMediumTextOpacity;

    // Large centered text
    ctx.fillStyle = 'rgba(255, 82, 82, ' + alpha + ')';
    ctx.font = 'bold 42px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No Medium = No Sound!', w / 2 + 30, h / 2 - 20);

    // Subtitle
    ctx.fillStyle = 'rgba(160, 176, 208, ' + (alpha * 0.8) + ')';
    ctx.font = '22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Without air particles, vibrations have nothing to push.', w / 2 + 30, h / 2 + 25);

    // Vacuum label
    ctx.fillStyle = 'rgba(255, 171, 64, ' + (alpha * 0.6) + ')';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('VACUUM', w / 2 + 30, h / 2 + 60);
  }

  /* ---------- Cleanup ---------- */
  destroy() {
    this.deactivate();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
  }
}
