/* ============================================
   WAVE MAKER SIMULATION
   Day 1: What Are Waves?
   Sound & Light Waves - Grades 5/6
   ============================================ */

class WaveMakerSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = null;
    this.width = 0;
    this.height = 0;

    // Particle chain
    this.particles = [];
    this.numParticles = 40;
    this.particleRadius = 7;
    this.restY = 0;
    this.spacing = 0;

    // Wave physics
    this.speed = 5;
    this.springConstant = 0.3;
    this.neighborForce = 0.18; // Reduced to prevent amplitude buildup
    this.damping = 0.91; // Increased damping

    // Pulse / continuous state
    this.continuous = false;
    this.continuousPhase = 0;
    this.continuousFrequency = 0.08;

    // Animation
    this.animationId = null;
    this.isActive = false;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.fixedStep = 1000 / 60; // target 60fps physics

    // ResizeObserver reference
    this.resizeObserver = null;

    // Colors
    this.colorCyan = '#00e5ff';
    this.colorLine = 'rgba(0, 229, 255, 0.35)';
    this.colorRestLine = 'rgba(255, 255, 255, 0.08)';
    this.colorBg = '#0f1729';
    this.colorArrowOrange = 'rgba(255, 171, 64, ';
    this.colorEnergyGreen = 'rgba(105, 240, 174, ';

    this.init();
  }

  init() {
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.resize();
    this.createParticles();
    this.updateSpeed();

    // Observe parent for resize
    const parent = this.canvas.parentElement;
    if (parent && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
        this.repositionParticles();
      });
      this.resizeObserver.observe(parent);
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    let w = 600;
    let h = 300;

    if (parent) {
      const rect = parent.getBoundingClientRect();
      w = rect.width || 600;
      h = rect.height || 300;
    }

    // Null guard: if dimensions are 0, use fallback
    if (w <= 0) w = 600;
    if (h <= 0) h = 300;

    const dpr = window.devicePixelRatio || 1;

    this.width = w;
    this.height = h;

    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);

    this.restY = h / 2;

    // Adjust particle count for small canvases
    if (w < 500) {
      this.numParticles = 25;
    } else if (w < 800) {
      this.numParticles = 35;
    } else {
      this.numParticles = 40;
    }

    this.spacing = (w - 60) / (this.numParticles - 1);
    this.particleRadius = 7;
  }

  createParticles() {
    this.particles = [];
    for (let i = 0; i < this.numParticles; i++) {
      this.particles.push({
        x: 30 + i * this.spacing,
        y: this.restY,
        vy: 0
      });
    }
  }

  repositionParticles() {
    // Reposition existing particles to new layout without resetting displacement
    const oldLen = this.particles.length;
    const newLen = this.numParticles;

    if (oldLen === 0) {
      this.createParticles();
      return;
    }

    // If count changed, recreate
    if (oldLen !== newLen) {
      this.createParticles();
      return;
    }

    // Otherwise just update x positions
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].x = 30 + i * this.spacing;
    }
  }

  createPulse() {
    // Send a Gaussian displacement from the left side
    const pulseWidth = 5;
    const amplitude = this.height * 0.14;

    for (let i = 0; i < Math.min(pulseWidth * 2 + 1, this.numParticles); i++) {
      const dist = (i - pulseWidth) / (pulseWidth * 0.4);
      const displacement = amplitude * Math.exp(-0.5 * dist * dist);
      this.particles[i].vy += -displacement * 0.18;
    }
  }

  toggleContinuous() {
    this.continuous = !this.continuous;
    if (!this.continuous) {
      this.continuousPhase = 0;
    }
    return this.continuous;
  }

  setSpeed(value) {
    this.speed = value;
    this.updateSpeed();
  }

  updateSpeed() {
    // Map slider 1-10 to physics parameters
    this.neighborForce = 0.15 + (this.speed - 1) * 0.03;
    this.springConstant = 0.2 + (this.speed - 1) * 0.025;
    this.continuousFrequency = 0.04 + (this.speed - 1) * 0.012;
  }

  update() {
    const particles = this.particles;
    const restY = this.restY;

    // Drive the first particle with continuous sine wave
    if (this.continuous) {
      this.continuousPhase += this.continuousFrequency;
      const amp = this.height * 0.12; // Reduced to prevent amplitude buildup
      particles[0].y = restY + Math.sin(this.continuousPhase) * amp;
      particles[0].vy = 0;
    }

    // Physics: spring to rest + neighbor coupling
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (this.continuous && i === 0) continue;

      // Spring force toward rest
      const displacement = p.y - restY;
      let force = -this.springConstant * displacement;

      // Neighbor coupling (wave propagation)
      if (i > 0) {
        force += this.neighborForce * (particles[i - 1].y - p.y);
      }
      if (i < particles.length - 1) {
        force += this.neighborForce * (particles[i + 1].y - p.y);
      }

      p.vy += force;
      p.vy *= this.damping;
      p.y += p.vy;

      // Keep x fixed
      p.x = 30 + i * this.spacing;
    }
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const particles = this.particles;

    // Clear
    ctx.fillStyle = this.colorBg;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Rest position dashed line
    ctx.strokeStyle = this.colorRestLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(20, this.restY);
    ctx.lineTo(w - 20, this.restY);
    ctx.stroke();
    ctx.setLineDash([]);

    // "rest position" label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('rest position', w - 24, this.restY - 10);

    // Displacement arrows on every ~8th particle
    this.drawDisplacementArrows(ctx);

    // Connecting lines
    ctx.strokeStyle = this.colorLine;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(particles[0].x, particles[0].y);
    for (let i = 1; i < particles.length; i++) {
      ctx.lineTo(particles[i].x, particles[i].y);
    }
    ctx.stroke();

    // Glow fill under the wave
    ctx.beginPath();
    ctx.moveTo(particles[0].x, particles[0].y);
    for (let i = 1; i < particles.length; i++) {
      ctx.lineTo(particles[i].x, particles[i].y);
    }
    ctx.lineTo(particles[particles.length - 1].x, this.restY);
    ctx.lineTo(particles[0].x, this.restY);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, this.restY - 80, 0, this.restY + 80);
    gradient.addColorStop(0, 'rgba(0, 229, 255, 0.08)');
    gradient.addColorStop(0.5, 'rgba(0, 229, 255, 0.03)');
    gradient.addColorStop(1, 'rgba(0, 229, 255, 0.08)');
    ctx.fillStyle = gradient;
    ctx.fill();

    // Particle dots with glow halos
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const displacement = Math.abs(p.y - this.restY);
      const intensity = Math.min(1, displacement / 40);

      // Glow halo on displaced particles
      if (displacement > 2) {
        // Outer halo
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.particleRadius + 8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 229, 255, ${0.08 * intensity})`;
        ctx.fill();

        // Inner halo
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.particleRadius + 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 229, 255, ${0.18 * intensity})`;
        ctx.fill();
      }

      // Main particle
      ctx.beginPath();
      ctx.arc(p.x, p.y, this.particleRadius, 0, Math.PI * 2);
      const r = Math.round(0 + 79 * (1 - intensity));
      const g = Math.round(229 - 34 * intensity);
      ctx.fillStyle = `rgb(${r}, ${g}, 255)`;
      ctx.fill();

      // White highlight
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y - 1.5, this.particleRadius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fill();
    }

    // Energy direction arrow at bottom (green)
    this.drawEnergyArrow(ctx);

    // Particle motion label (orange vertical)
    this.drawMotionLabel(ctx);
  }

  drawDisplacementArrows(ctx) {
    // Orange arrows on every ~8th particle showing displacement direction
    const step = Math.max(1, Math.floor(this.numParticles / 8));
    ctx.lineWidth = 2;

    for (let i = step; i < this.particles.length - 1; i += step) {
      const p = this.particles[i];
      const displacement = p.y - this.restY;

      if (Math.abs(displacement) < 4) continue;

      const arrowLen = Math.min(Math.abs(displacement) * 0.6, 25);
      const direction = displacement > 0 ? 1 : -1;
      const alpha = Math.min(0.7, Math.abs(displacement) / 50);

      ctx.strokeStyle = this.colorArrowOrange + alpha + ')';
      ctx.beginPath();
      ctx.moveTo(p.x, this.restY);
      ctx.lineTo(p.x, this.restY + direction * arrowLen);
      ctx.stroke();

      // Arrow head
      const headSize = 5;
      const tipY = this.restY + direction * arrowLen;
      ctx.beginPath();
      ctx.moveTo(p.x, tipY);
      ctx.lineTo(p.x - headSize, tipY - direction * headSize);
      ctx.moveTo(p.x, tipY);
      ctx.lineTo(p.x + headSize, tipY - direction * headSize);
      ctx.stroke();
    }
  }

  drawEnergyArrow(ctx) {
    const y = this.height - 28;
    const startX = 50;
    const endX = this.width - 50;

    // Green dashed line
    ctx.strokeStyle = this.colorEnergyGreen + '0.5)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrow head
    ctx.fillStyle = this.colorEnergyGreen + '0.5)';
    ctx.beginPath();
    ctx.moveTo(endX, y);
    ctx.lineTo(endX - 12, y - 6);
    ctx.lineTo(endX - 12, y + 6);
    ctx.closePath();
    ctx.fill();

    // Label
    ctx.fillStyle = this.colorEnergyGreen + '0.7)';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Energy travels this way \u2192', (startX + endX) / 2, y - 10);
  }

  drawMotionLabel(ctx) {
    // Double-headed vertical arrow on the left
    const x = 28;
    const topY = this.restY - 40;
    const botY = this.restY + 40;

    ctx.strokeStyle = this.colorArrowOrange + '0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
    ctx.stroke();

    // Top arrowhead
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - 5, topY + 8);
    ctx.moveTo(x, topY);
    ctx.lineTo(x + 5, topY + 8);
    ctx.stroke();

    // Bottom arrowhead
    ctx.beginPath();
    ctx.moveTo(x, botY);
    ctx.lineTo(x - 5, botY - 8);
    ctx.moveTo(x, botY);
    ctx.lineTo(x + 5, botY - 8);
    ctx.stroke();

    // Rotated label
    ctx.save();
    ctx.translate(x - 12, this.restY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = this.colorArrowOrange + '0.6)';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Particles move', 0, 0);
    ctx.restore();
  }

  /* ---------- Animation loop with delta-time ---------- */

  animate(timestamp) {
    if (!this.isActive) return;

    if (!this.lastTimestamp) {
      this.lastTimestamp = timestamp;
    }

    const delta = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;

    // Clamp delta to avoid spiral of death on tab-switch
    const clampedDelta = Math.min(delta, 100);
    this.accumulator += clampedDelta;

    // Run fixed-step physics updates
    while (this.accumulator >= this.fixedStep) {
      this.update();
      this.accumulator -= this.fixedStep;
    }

    this.draw();
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));
  }

  /* ---------- Lifecycle ---------- */

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));
  }

  deactivate() {
    this.isActive = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  destroy() {
    this.deactivate();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }
}
