/* ============================================
   COLOR & VISION SIMULATION
   Day 7: How We See - Light, Eyes & Color
   Sound & Light Waves - Grades 5/6
   ============================================ */

class ColorVisionSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = null;
    this.width = 0;
    this.height = 0;

    // State
    this.lightColor = 'white';    // white, red, green, blue
    this.objectColor = 'red';     // red, green, blue, white, black
    this.lightsOn = true;

    // Positions (recalculated on resize)
    this.sourceX = 0;
    this.sourceY = 0;
    this.objectX = 0;
    this.objectY = 0;
    this.eyeX = 0;
    this.eyeY = 0;

    // Ray particles
    this.incomingRays = [];    // source -> object
    this.reflectedRays = [];   // object -> eye
    this.absorbedBursts = [];  // absorption flash effects
    this.spawnTimer = 0;
    this.spawnInterval = 8;    // frames between spawns

    // Color definitions (RGB)
    this.colors = {
      red:   { r: 255, g: 70,  b: 70  },
      green: { r: 80,  g: 230, b: 130 },
      blue:  { r: 80,  g: 180, b: 255 },
      white: { r: 240, g: 244, b: 255 },
      black: { r: 40,  g: 40,  b: 50  }
    };

    // Visual settings
    this.bgColor = '#0f1729';
    this.eyeColor = '#f0f4ff';

    // Animation
    this.animationId = null;
    this.isRunning = false;
    this.frameCount = 0;

    this.init();
  }

  init() {
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.resize();
    this.calculatePositions();

    // Handle resize
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
      this.calculatePositions();
    });
    this.resizeObserver.observe(this.canvas.parentElement);

    // Start animation
    this.isRunning = true;
    this.animate();
  }

  resize() {
    const wrapper = this.canvas.parentElement;
    const rect = wrapper.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = this.width + 'px';
    this.canvas.style.height = this.height + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
  }

  calculatePositions() {
    const w = this.width;
    const h = this.height;

    // Triangle pattern: light source top-left, object bottom-center, eye top-right
    this.sourceX = w * 0.20;
    this.sourceY = h * 0.25;

    this.objectX = w * 0.50;
    this.objectY = h * 0.65;

    this.eyeX = w * 0.80;
    this.eyeY = h * 0.25;

    // Sizing based on canvas dimensions
    this.elementScale = Math.min(w / 900, h / 400, 1.2);
    this.elementScale = Math.max(this.elementScale, 0.5);
  }

  // ---- Public API ----

  setLightColor(color) {
    this.lightColor = color;
    this.incomingRays = [];
    this.reflectedRays = [];
  }

  setObjectColor(color) {
    this.objectColor = color;
    this.reflectedRays = [];
  }

  toggleLights() {
    this.lightsOn = !this.lightsOn;
    if (!this.lightsOn) {
      this.incomingRays = [];
      this.reflectedRays = [];
    }
  }

  getPerceivedColor() {
    if (!this.lightsOn) {
      return { name: 'NOTHING', css: 'rgb(40,40,50)' };
    }

    const reflected = this._computeReflection();
    if (!reflected) {
      return { name: 'DARK', css: 'rgb(40,40,50)' };
    }

    return { name: reflected.name, css: `rgb(${reflected.r},${reflected.g},${reflected.b})` };
  }

  // ---- Color reflection logic ----

  _computeReflection() {
    const light = this.lightColor;
    const obj = this.objectColor;

    // Black object absorbs most light, but reflects a tiny bit (that's how we see it!)
    if (obj === 'black') {
      // Reflects about 5% of incoming light
      const lc = this.colors[light];
      return {
        r: Math.round(lc.r * 0.08),
        g: Math.round(lc.g * 0.08),
        b: Math.round(lc.b * 0.08),
        name: 'VERY DARK'
      };
    }

    // White object reflects whatever light hits it
    if (obj === 'white') {
      return { ...this.colors[light], name: this._colorName(light) };
    }

    // White light on colored object -> reflected color = object color
    if (light === 'white') {
      return { ...this.colors[obj], name: this._colorName(obj) };
    }

    // Colored light on matching object -> reflects that color
    if (light === obj) {
      return { ...this.colors[obj], name: this._colorName(obj) };
    }

    // Colored light on different colored object -> mostly absorbed (appears very dark)
    // Reflects about 3% of the light
    const lc = this.colors[light];
    return {
      r: Math.round(lc.r * 0.05),
      g: Math.round(lc.g * 0.05),
      b: Math.round(lc.b * 0.05),
      name: 'DARK'
    };
  }

  _colorName(c) {
    const names = { red: 'RED', green: 'GREEN', blue: 'BLUE', white: 'WHITE' };
    return names[c] || c.toUpperCase();
  }

  _colorCSS(colorObj) {
    return `rgb(${colorObj.r},${colorObj.g},${colorObj.b})`;
  }

  _colorCSSAlpha(colorObj, a) {
    return `rgba(${colorObj.r},${colorObj.g},${colorObj.b},${a})`;
  }

  // ---- Ray spawning ----

  _spawnRays() {
    if (!this.lightsOn) return;

    this.spawnTimer++;
    if (this.spawnTimer < this.spawnInterval) return;
    this.spawnTimer = 0;

    const lc = this.colors[this.lightColor];

    // Spawn 2-3 rays from source toward object
    const numRays = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < numRays; i++) {
      const spread = (Math.random() - 0.5) * 30 * this.elementScale;
      const targetY = this.objectY + spread;

      this.incomingRays.push({
        x: this.sourceX + 30 * this.elementScale,
        y: this.sourceY + (Math.random() - 0.5) * 10 * this.elementScale,
        targetX: this.objectX - 22 * this.elementScale,
        targetY: targetY,
        speed: 3 + Math.random() * 2,
        progress: 0,       // 0 to 1
        r: lc.r,
        g: lc.g,
        b: lc.b,
        size: 3 + Math.random() * 2,
        alive: true
      });
    }
  }

  _updateRays() {
    const reflected = this._computeReflection();

    // Update incoming rays
    for (let i = this.incomingRays.length - 1; i >= 0; i--) {
      const ray = this.incomingRays[i];

      // Store start position if not already stored
      if (!ray.startX) {
        ray.startX = this.sourceX + 30 * this.elementScale;
        ray.startY = ray.y;
      }

      const dx = ray.targetX - ray.startX;
      const dy = ray.targetY - ray.startY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const step = ray.speed / dist;
      ray.progress += step;

      // Lerp both x and y using the same progress value for straight line movement
      ray.x = this._lerp(ray.startX, ray.targetX, ray.progress);
      ray.y = this._lerp(ray.startY, ray.targetY, ray.progress);

      // Hit the object
      if (ray.progress >= 1) {
        // Spawn reflected ray or absorption burst
        if (reflected) {
          const eyeSpread = (Math.random() - 0.5) * 20 * this.elementScale;
          // Start reflection from where the incoming ray hit (left side of object)
          const bounceX = ray.targetX;
          const bounceY = ray.targetY;
          this.reflectedRays.push({
            x: bounceX,
            y: bounceY,
            startX: bounceX,
            startY: bounceY,
            targetX: this.eyeX - 28 * this.elementScale,
            targetY: this.eyeY + eyeSpread,
            speed: 3 + Math.random() * 2,
            progress: 0,
            r: reflected.r,
            g: reflected.g,
            b: reflected.b,
            size: 3 + Math.random() * 2,
            alive: true
          });
        } else {
          // Absorption burst
          this.absorbedBursts.push({
            x: this.objectX + (Math.random() - 0.5) * 20 * this.elementScale,
            y: this.objectY + (Math.random() - 0.5) * 20 * this.elementScale,
            r: ray.r,
            g: ray.g,
            b: ray.b,
            life: 1.0,
            size: 6 + Math.random() * 4
          });
        }
        this.incomingRays.splice(i, 1);
      }
    }

    // Update reflected rays
    for (let i = this.reflectedRays.length - 1; i >= 0; i--) {
      const ray = this.reflectedRays[i];
      const dx = ray.targetX - ray.startX;
      const dy = ray.targetY - ray.startY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const step = ray.speed / dist;
      ray.progress += step;

      // Lerp both x and y using the same progress value for straight line movement
      ray.x = this._lerp(ray.startX, ray.targetX, ray.progress);
      ray.y = this._lerp(ray.startY, ray.targetY, ray.progress);

      // Reached the eye
      if (ray.progress >= 1) {
        this.reflectedRays.splice(i, 1);
      }
    }

    // Update absorption bursts
    for (let i = this.absorbedBursts.length - 1; i >= 0; i--) {
      const burst = this.absorbedBursts[i];
      burst.life -= 0.04;
      if (burst.life <= 0) {
        this.absorbedBursts.splice(i, 1);
      }
    }

    // Limit array sizes
    if (this.incomingRays.length > 80) {
      this.incomingRays.splice(0, this.incomingRays.length - 80);
    }
    if (this.reflectedRays.length > 80) {
      this.reflectedRays.splice(0, this.reflectedRays.length - 80);
    }
  }

  _lerp(a, b, t) {
    return a + (b - a) * Math.min(t, 1);
  }

  // ---- Drawing ----

  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const s = this.elementScale;

    // Clear
    ctx.fillStyle = this.bgColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Draw labels above each element
    ctx.font = `bold ${Math.round(14 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';

    // Darkness overlay if lights off
    if (!this.lightsOn) {
      this._drawLightSource(ctx, s, true);
      this._drawObject(ctx, s, true);
      this._drawEye(ctx, s, true);

      // Big "DARK" text
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.font = `bold ${Math.round(36 * s)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('NO LIGHT', w * 0.5, h * 0.15);

      ctx.font = `${Math.round(16 * s)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillText('The eye sees NOTHING', w * 0.5, h * 0.15 + 30 * s);
      return;
    }

    // Draw connection arrows (dashed lines underneath)
    this._drawFlowArrows(ctx, s);

    // Draw rays first (behind elements)
    this._drawRays(ctx, s);

    // Draw absorption bursts
    this._drawAbsorptionBursts(ctx);

    // Draw main elements
    this._drawLightSource(ctx, s, false);
    this._drawObject(ctx, s, false);
    this._drawEye(ctx, s, false);

    // Draw element labels
    this._drawLabels(ctx, s);
  }

  _drawFlowArrows(ctx, s) {
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';

    // Source to object
    ctx.beginPath();
    ctx.moveTo(this.sourceX + 40 * s, this.sourceY);
    ctx.lineTo(this.objectX - 35 * s, this.objectY);
    ctx.stroke();

    // Object to eye
    ctx.beginPath();
    ctx.moveTo(this.objectX + 35 * s, this.objectY);
    ctx.lineTo(this.eyeX - 40 * s, this.eyeY);
    ctx.stroke();

    ctx.setLineDash([]);
  }

  _drawLightSource(ctx, s, dark) {
    const x = this.sourceX;
    const y = this.sourceY;
    const lc = dark ? { r: 30, g: 30, b: 40 } : this.colors[this.lightColor];

    // Glow behind the bulb
    if (!dark) {
      const glowGrad = ctx.createRadialGradient(x, y, 5 * s, x, y, 60 * s);
      glowGrad.addColorStop(0, this._colorCSSAlpha(lc, 0.25));
      glowGrad.addColorStop(0.5, this._colorCSSAlpha(lc, 0.08));
      glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(x - 70 * s, y - 70 * s, 140 * s, 140 * s);
    }

    // Lamp base (trapezoid)
    ctx.fillStyle = dark ? '#1a1a28' : '#2a3050';
    ctx.beginPath();
    ctx.moveTo(x - 16 * s, y + 28 * s);
    ctx.lineTo(x + 16 * s, y + 28 * s);
    ctx.lineTo(x + 12 * s, y + 40 * s);
    ctx.lineTo(x - 12 * s, y + 40 * s);
    ctx.closePath();
    ctx.fill();

    // Lamp neck
    ctx.fillStyle = dark ? '#1a1a28' : '#3a4570';
    ctx.fillRect(x - 5 * s, y + 10 * s, 10 * s, 20 * s);

    // Bulb shape (circle on top)
    ctx.beginPath();
    ctx.arc(x, y - 5 * s, 24 * s, 0, Math.PI * 2);
    if (dark) {
      ctx.fillStyle = '#1a1a28';
    } else {
      const bulbGrad = ctx.createRadialGradient(x, y - 5 * s, 2 * s, x, y - 5 * s, 24 * s);
      bulbGrad.addColorStop(0, this._colorCSSAlpha(lc, 0.95));
      bulbGrad.addColorStop(0.6, this._colorCSSAlpha(lc, 0.7));
      bulbGrad.addColorStop(1, this._colorCSSAlpha(lc, 0.4));
      ctx.fillStyle = bulbGrad;
    }
    ctx.fill();

    // Bulb outline
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.05)' : this._colorCSSAlpha(lc, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Highlight on bulb
    if (!dark) {
      ctx.beginPath();
      ctx.arc(x - 6 * s, y - 12 * s, 6 * s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fill();
    }

    // Pulsing rays from bulb when on
    if (!dark) {
      const pulse = 0.5 + 0.5 * Math.sin(this.frameCount * 0.05);
      const rayLen = (8 + pulse * 6) * s;
      ctx.strokeStyle = this._colorCSSAlpha(lc, 0.3 + pulse * 0.2);
      ctx.lineWidth = 2;
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
        const startR = 26 * s;
        const sx = x + Math.cos(angle) * startR;
        const sy = (y - 5 * s) + Math.sin(angle) * startR;
        const ex = x + Math.cos(angle) * (startR + rayLen);
        const ey = (y - 5 * s) + Math.sin(angle) * (startR + rayLen);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    }
  }

  _drawObject(ctx, s, dark) {
    const x = this.objectX;
    const y = this.objectY;
    const oc = dark ? { r: 20, g: 20, b: 28 } : this.colors[this.objectColor];
    const radius = 30 * s;

    // Shadow
    ctx.beginPath();
    ctx.ellipse(x, y + radius + 8 * s, radius * 0.8, 6 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fill();

    // The object (sphere with gradient)
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);

    if (dark) {
      ctx.fillStyle = '#141420';
    } else {
      const objGrad = ctx.createRadialGradient(
        x - radius * 0.3, y - radius * 0.3, radius * 0.1,
        x, y, radius
      );

      if (this.objectColor === 'black') {
        objGrad.addColorStop(0, 'rgb(60, 60, 70)');
        objGrad.addColorStop(1, 'rgb(20, 20, 28)');
      } else if (this.objectColor === 'white') {
        objGrad.addColorStop(0, 'rgb(255, 255, 255)');
        objGrad.addColorStop(1, 'rgb(180, 190, 210)');
      } else {
        const brightR = Math.min(255, oc.r + 60);
        const brightG = Math.min(255, oc.g + 60);
        const brightB = Math.min(255, oc.b + 60);
        objGrad.addColorStop(0, `rgb(${brightR},${brightG},${brightB})`);
        objGrad.addColorStop(1, this._colorCSS(oc));
      }
      ctx.fillStyle = objGrad;
    }
    ctx.fill();

    // Object outline
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.05)' : this._colorCSSAlpha(oc, 0.5);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Highlight
    if (!dark) {
      ctx.beginPath();
      ctx.arc(x - radius * 0.25, y - radius * 0.3, radius * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fill();
    }
  }

  _drawEye(ctx, s, dark) {
    const x = this.eyeX;
    const y = this.eyeY;
    const reflected = this._computeReflection();
    const seesSomething = this.lightsOn && reflected;

    // Eye shape (almond)
    const ew = 36 * s;   // eye half-width
    const eh = 20 * s;   // eye half-height

    // Eye white
    ctx.beginPath();
    ctx.moveTo(x - ew, y);
    ctx.quadraticCurveTo(x, y - eh * 1.4, x + ew, y);
    ctx.quadraticCurveTo(x, y + eh * 1.4, x - ew, y);
    ctx.closePath();

    if (dark) {
      ctx.fillStyle = '#1a1a28';
    } else {
      ctx.fillStyle = this.eyeColor;
    }
    ctx.fill();

    // Eye outline
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(160, 176, 208, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Iris
    const irisRadius = 12 * s;
    ctx.beginPath();
    ctx.arc(x, y, irisRadius, 0, Math.PI * 2);

    if (dark) {
      ctx.fillStyle = '#1a1a28';
    } else if (seesSomething) {
      // Iris tinted by reflected color
      const rc = reflected;
      const irisGrad = ctx.createRadialGradient(x, y, 2 * s, x, y, irisRadius);
      irisGrad.addColorStop(0, '#111');
      irisGrad.addColorStop(0.4, `rgba(${Math.round(rc.r * 0.3)},${Math.round(rc.g * 0.3)},${Math.round(rc.b * 0.3)}, 0.9)`);
      irisGrad.addColorStop(1, 'rgb(60, 100, 140)');
      ctx.fillStyle = irisGrad;
    } else {
      ctx.fillStyle = 'rgb(60, 80, 110)';
    }
    ctx.fill();

    // Pupil
    const pupilRadius = 5 * s;
    ctx.beginPath();
    ctx.arc(x, y, pupilRadius, 0, Math.PI * 2);
    ctx.fillStyle = dark ? '#0a0a14' : '#0a0f1e';
    ctx.fill();

    // Eye highlight (glint)
    if (!dark) {
      ctx.beginPath();
      ctx.arc(x + 3 * s, y - 4 * s, 3 * s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fill();
    }

    // If eye sees color, draw a subtle glow matching that color
    if (seesSomething && !dark) {
      const rc = reflected;
      const glow = ctx.createRadialGradient(x, y, ew * 0.5, x, y, ew * 1.5);
      glow.addColorStop(0, this._colorCSSAlpha(rc, 0.12));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - ew * 2, y - ew * 2, ew * 4, ew * 4);
    }

    // If dark/nothing - X marks or closed lids indicator
    if (this.lightsOn && !reflected && !dark) {
      // Small "X" under the eye to indicate "sees nothing"
      ctx.strokeStyle = 'rgba(255, 82, 82, 0.5)';
      ctx.lineWidth = 2;
      const xSize = 8 * s;
      const xOff = eh * 1.4 + 12 * s;
      ctx.beginPath();
      ctx.moveTo(x - xSize, y + xOff - xSize);
      ctx.lineTo(x + xSize, y + xOff + xSize);
      ctx.moveTo(x + xSize, y + xOff - xSize);
      ctx.lineTo(x - xSize, y + xOff + xSize);
      ctx.stroke();
    }
  }

  _drawLabels(ctx, s) {
    ctx.textAlign = 'center';

    // Light source label
    ctx.font = `bold ${Math.round(14 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 215, 64, 0.8)';
    ctx.fillText('LIGHT SOURCE', this.sourceX, this.sourceY + 56 * s);
    ctx.font = `${Math.round(12 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 215, 64, 0.5)';
    ctx.fillText('(' + this.lightColor + ')', this.sourceX, this.sourceY + 72 * s);

    // Object label
    ctx.font = `bold ${Math.round(14 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(0, 229, 255, 0.8)';
    ctx.fillText('OBJECT', this.objectX, this.objectY + 56 * s);
    ctx.font = `${Math.round(12 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
    ctx.fillText('(' + this.objectColor + ')', this.objectX, this.objectY + 72 * s);

    // Eye label
    const reflected = this._computeReflection();
    ctx.font = `bold ${Math.round(14 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(105, 240, 174, 0.8)';
    ctx.fillText('YOUR EYE', this.eyeX, this.eyeY + 48 * s);

    if (reflected) {
      ctx.font = `bold ${Math.round(13 * s)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = this._colorCSSAlpha(reflected, 0.8);
      ctx.fillText('Sees: ' + reflected.name, this.eyeX, this.eyeY + 64 * s);
    } else if (this.lightsOn) {
      ctx.font = `bold ${Math.round(13 * s)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 82, 82, 0.7)';
      ctx.fillText('Sees: NOTHING', this.eyeX, this.eyeY + 64 * s);
    }

    // Reflect / Absorb labels near object
    if (this.lightsOn) {
      const labelY = this.objectY - 48 * s;
      if (reflected) {
        ctx.font = `bold ${Math.round(12 * s)}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(105, 240, 174, 0.7)';
        ctx.fillText('REFLECTS', this.objectX + 45 * s, labelY);

        // Small arrow pointing toward eye
        ctx.strokeStyle = 'rgba(105, 240, 174, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.objectX + 70 * s, labelY + 4 * s);
        ctx.lineTo(this.objectX + 85 * s, labelY + 4 * s);
        ctx.stroke();
        // Arrowhead
        ctx.beginPath();
        ctx.moveTo(this.objectX + 85 * s, labelY + 4 * s);
        ctx.lineTo(this.objectX + 80 * s, labelY);
        ctx.moveTo(this.objectX + 85 * s, labelY + 4 * s);
        ctx.lineTo(this.objectX + 80 * s, labelY + 8 * s);
        ctx.stroke();
      }

      if (this.objectColor === 'black' || (this.lightColor !== 'white' && this.objectColor !== 'white' && this.lightColor !== this.objectColor)) {
        ctx.font = `bold ${Math.round(12 * s)}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255, 82, 82, 0.7)';
        const absorbY = reflected ? labelY + 16 * s : labelY;
        ctx.fillText('ABSORBS', this.objectX - 50 * s, absorbY);
      } else if (this.objectColor !== 'white' && this.lightColor === 'white') {
        // White light: object absorbs other colors
        ctx.font = `${Math.round(11 * s)}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(255, 82, 82, 0.5)';
        ctx.fillText('absorbs other colors', this.objectX - 55 * s, labelY + 16 * s);
      }
    }
  }

  _drawRays(ctx, s) {
    // Draw incoming rays (source to object)
    for (const ray of this.incomingRays) {
      const alpha = 0.6 + 0.3 * Math.sin(this.frameCount * 0.1);
      ctx.beginPath();
      ctx.arc(ray.x, ray.y, ray.size * s * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${ray.r},${ray.g},${ray.b},${alpha})`;
      ctx.fill();

      // Trail
      const trailLen = 12 * s;
      const dx = ray.targetX - (this.sourceX + 30 * s);
      const dy = ray.targetY - ray.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const nx = -dx / dist;
      const ny = -dy / dist;

      const grad = ctx.createLinearGradient(
        ray.x, ray.y,
        ray.x + nx * trailLen, ray.y + ny * trailLen
      );
      grad.addColorStop(0, `rgba(${ray.r},${ray.g},${ray.b},${alpha * 0.5})`);
      grad.addColorStop(1, `rgba(${ray.r},${ray.g},${ray.b},0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = ray.size * s * 0.4;
      ctx.beginPath();
      ctx.moveTo(ray.x, ray.y);
      ctx.lineTo(ray.x + nx * trailLen, ray.y + ny * trailLen);
      ctx.stroke();
    }

    // Draw reflected rays (object to eye)
    for (const ray of this.reflectedRays) {
      const alpha = 0.7 + 0.2 * Math.sin(this.frameCount * 0.12);
      ctx.beginPath();
      ctx.arc(ray.x, ray.y, ray.size * s * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${ray.r},${ray.g},${ray.b},${alpha})`;
      ctx.fill();

      // Trail
      const trailLen = 12 * s;
      const startX = this.objectX + 22 * s;
      const dx = ray.targetX - startX;
      const dy = ray.targetY - ray.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const nx = -dx / dist;
      const ny = -dy / dist;

      const grad = ctx.createLinearGradient(
        ray.x, ray.y,
        ray.x + nx * trailLen, ray.y + ny * trailLen
      );
      grad.addColorStop(0, `rgba(${ray.r},${ray.g},${ray.b},${alpha * 0.5})`);
      grad.addColorStop(1, `rgba(${ray.r},${ray.g},${ray.b},0)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = ray.size * s * 0.4;
      ctx.beginPath();
      ctx.moveTo(ray.x, ray.y);
      ctx.lineTo(ray.x + nx * trailLen, ray.y + ny * trailLen);
      ctx.stroke();
    }
  }

  _drawAbsorptionBursts(ctx) {
    for (const burst of this.absorbedBursts) {
      const alpha = burst.life * 0.6;
      const radius = burst.size * (1 + (1 - burst.life) * 2);

      ctx.beginPath();
      ctx.arc(burst.x, burst.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${burst.r},${burst.g},${burst.b},${alpha * 0.3})`;
      ctx.fill();

      // Inner bright core
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, radius * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${burst.r},${burst.g},${burst.b},${alpha * 0.6})`;
      ctx.fill();

      // X mark over absorption
      if (burst.life > 0.5) {
        const xAlpha = (burst.life - 0.5) * 2;
        ctx.strokeStyle = `rgba(255, 82, 82, ${xAlpha * 0.6})`;
        ctx.lineWidth = 2;
        const xs = radius * 0.6;
        ctx.beginPath();
        ctx.moveTo(burst.x - xs, burst.y - xs);
        ctx.lineTo(burst.x + xs, burst.y + xs);
        ctx.moveTo(burst.x + xs, burst.y - xs);
        ctx.lineTo(burst.x - xs, burst.y + xs);
        ctx.stroke();
      }
    }
  }

  // ---- Animation loop ----

  update() {
    this.frameCount++;
    this._spawnRays();
    this._updateRays();
  }

  animate() {
    if (!this.isRunning) return;

    this.update();
    this.draw();
    this.animationId = requestAnimationFrame(() => this.animate());
  }

  destroy() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }
}
