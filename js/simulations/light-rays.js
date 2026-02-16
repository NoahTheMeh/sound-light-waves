/* ============================================
   LIGHT RAYS SIMULATION
   Day 6: Light Interactions - Reflection, Refraction, Absorption
   Interactive light ray lab with multiple materials
   Time-based animation using performance.now() and delta-time
   ============================================ */

class LightRaysSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Display dimensions (CSS pixels)
    this.width = 0;
    this.height = 0;
    this.dpr = window.devicePixelRatio || 1;

    // Ray parameters
    this.angle = 45;          // incoming angle in degrees (from normal)
    this.material = 'mirror'; // mirror | glass | water | dark | prism

    // Refractive indices (Snell's law)
    this.n_air = 1.0;
    this.n_glass = 1.5;
    this.n_water = 1.33;

    // Colors
    this.colors = {
      incoming:      '#ffd740',
      reflected:     '#4fc3f7',
      refracted:     '#b388ff',
      surface:       '#a0b0d0',
      normal:        'rgba(255, 255, 255, 0.35)',
      label:         '#ffffff',
      bg:            '#0a1020',
      flashlight:    '#555555',
      flashlightRim: '#888888',
      // Prism rainbow ROYGBIV
      rainbow: [
        '#ff0000', // Red
        '#ff6600', // Orange
        '#ffdd00', // Yellow
        '#00cc00', // Green
        '#0066ff', // Blue
        '#4400cc', // Indigo
        '#8800aa'  // Violet
      ]
    };

    // Time-based animation state
    this.isActive = false;
    this.animationId = null;
    this.lastTimestamp = 0;     // previous frame timestamp (ms via performance.now())
    this.elapsedTime = 0;       // total elapsed time in milliseconds

    // ResizeObserver for auto-resize
    this._resizeObserver = null;
    this._setupResizeObserver();

    // Initial sizing
    this.resize();

    // Activate
    this.activate();
  }

  /* ---------- Public API ---------- */

  setMaterial(material) {
    this.material = material;
  }

  setAngle(angleDeg) {
    this.angle = Math.max(15, Math.min(75, angleDeg));
  }

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = performance.now();
    this._animate(this.lastTimestamp);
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
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /* ---------- Canvas management ---------- */

  _setupResizeObserver() {
    const wrapper = this.canvas ? this.canvas.parentElement : null;
    if (!wrapper) return;

    this._resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this._resizeObserver.observe(wrapper);
  }

  resize() {
    if (!this.canvas) return;
    const wrapper = this.canvas.parentElement;
    if (!wrapper) return;

    const rect = wrapper.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    // Zero-dimension guard
    if (w <= 0 || h <= 0) return;

    this.width = w;
    this.height = h;
    this.dpr = window.devicePixelRatio || 1;

    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
  }

  _animate(timestamp) {
    if (!this.isActive) return;

    // Delta time in milliseconds
    var dt = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;

    // Clamp delta to avoid huge jumps (e.g. tab hidden then restored)
    if (dt > 200) dt = 16;

    this.elapsedTime += dt;

    this.draw();

    this.animationId = requestAnimationFrame((t) => this._animate(t));
  }

  /* ---------- Main draw ---------- */

  draw() {
    var ctx = this.ctx;
    var w = this.width;
    var h = this.height;

    if (w <= 0 || h <= 0) return;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Background
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, w, h);

    // Draw based on material
    switch (this.material) {
      case 'mirror':  this.drawMirror(ctx, w, h); break;
      case 'glass':   this.drawGlassBlock(ctx, w, h); break;
      case 'water':   this.drawWaterSurface(ctx, w, h); break;
      case 'dark':    this.drawDarkSurface(ctx, w, h); break;
      case 'prism':   this.drawPrism(ctx, w, h); break;
    }

    ctx.restore();
  }

  /* ==========================================================
     MIRROR MODE
     ========================================================== */

  drawMirror(ctx, w, h) {
    var surfaceY = h * 0.6;
    var hitX = w * 0.48;

    // Draw mirror surface with hatching
    this.drawSurfaceRect(ctx, hitX - 120, surfaceY, 240, 16, '#7aa4cc', 'rgba(79, 195, 247, 0.2)');
    this.drawMirrorHatch(ctx, hitX - 115, surfaceY + 2, 230, 12);

    // Label
    this.drawLabel(ctx, hitX, surfaceY + 32, 'MIRROR', '#4fc3f7', 14);

    // Normal line
    this.drawNormal(ctx, hitX, surfaceY - 180, hitX, surfaceY + 8);

    // Angles
    var angleRad = this.angle * Math.PI / 180;
    var rayLen = Math.min(260, h * 0.5);

    // Incoming ray: from upper-left
    var inStartX = hitX - Math.sin(angleRad) * rayLen;
    var inStartY = surfaceY - Math.cos(angleRad) * rayLen;

    // Reflected ray: to upper-right (equal angle)
    var refEndX = hitX + Math.sin(angleRad) * rayLen;
    var refEndY = surfaceY - Math.cos(angleRad) * rayLen;

    // Draw flashlight at start of incoming ray
    this.drawFlashlight(ctx, inStartX, inStartY, hitX, surfaceY);

    // Incoming ray
    this.drawRay(ctx, inStartX, inStartY, hitX, surfaceY, this.colors.incoming, 3.5, true);
    // Reflected ray
    this.drawRay(ctx, hitX, surfaceY, refEndX, refEndY, this.colors.reflected, 3.5, true);

    // Angle arcs
    this.drawAngleArc(ctx, hitX, surfaceY, -Math.PI / 2, -Math.PI / 2 + angleRad, 50, this.colors.incoming);
    this.drawAngleArc(ctx, hitX, surfaceY, -Math.PI / 2, -Math.PI / 2 - angleRad, 50, this.colors.reflected);

    // Angle degree labels
    this.drawLabel(ctx, hitX - 55, surfaceY - 80, this.angle + '\u00B0', this.colors.incoming, 15);
    this.drawLabel(ctx, hitX + 55, surfaceY - 80, this.angle + '\u00B0', this.colors.reflected, 15);

    // Ray labels
    this.drawLabel(ctx, (inStartX + hitX) / 2 - 30, (inStartY + surfaceY) / 2 - 12, 'Incoming ray', this.colors.incoming, 13);
    this.drawLabel(ctx, (refEndX + hitX) / 2 + 30, (refEndY + surfaceY) / 2 - 12, 'Reflected ray', this.colors.reflected, 13);

    // Info box
    this.drawInfoBox(ctx, w - 20, 20, 'right',
      'Reflection: Angle in = Angle out',
      'Light bounces off the smooth mirror surface.\nThe angle of incidence equals the angle of reflection.');
  }

  /* ==========================================================
     GLASS BLOCK MODE
     ========================================================== */

  drawGlassBlock(ctx, w, h) {
    var blockLeft = w * 0.35;
    var blockRight = w * 0.65;
    var blockTop = h * 0.3;
    var blockBottom = h * 0.7;
    var blockWidth = blockRight - blockLeft;
    var blockHeight = blockBottom - blockTop;

    // Glass block
    ctx.fillStyle = 'rgba(130, 170, 255, 0.12)';
    ctx.strokeStyle = 'rgba(130, 170, 255, 0.5)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, blockLeft, blockTop, blockWidth, blockHeight, 6);
    ctx.fill();
    ctx.stroke();

    // Glass label
    this.drawLabel(ctx, blockLeft + blockWidth / 2, blockTop + blockHeight / 2, 'GLASS (n=1.5)', 'rgba(130,170,255,0.6)', 15);
    this.drawLabel(ctx, blockLeft / 2, blockTop + blockHeight / 2, 'AIR', 'rgba(255,255,255,0.3)', 14);
    this.drawLabel(ctx, blockRight + (w - blockRight) / 2, blockTop + blockHeight / 2, 'AIR', 'rgba(255,255,255,0.3)', 14);

    // Entry point on left surface
    var entryY = blockTop + blockHeight * 0.4;
    var entryX = blockLeft;

    // Snell's law for entry: n_air * sin(angle) = n_glass * sin(refracted_angle)
    var angleRad = this.angle * Math.PI / 180;
    var sinRefracted = (this.n_air / this.n_glass) * Math.sin(angleRad);
    var refractedAngle = Math.asin(Math.min(sinRefracted, 1.0));

    // Incoming ray from the left
    var inLen = 220;
    var inSX = entryX - inLen;
    var inSY = entryY - Math.tan(angleRad) * inLen;

    // Draw flashlight
    this.drawFlashlight(ctx, inSX, inSY, entryX, entryY);

    // Incoming ray
    this.drawRay(ctx, inSX, inSY, entryX, entryY, this.colors.incoming, 3.5, true);

    // Normal at entry (horizontal)
    this.drawNormal(ctx, entryX - 60, entryY, entryX + 60, entryY);

    // Refracted ray inside glass - check if it exits right or bottom
    var potentialExitY = entryY + Math.tan(refractedAngle) * blockWidth;
    var exitX, exitY, exitingBottom;

    if (potentialExitY > blockBottom) {
      // Ray exits through bottom
      exitingBottom = true;
      exitY = blockBottom;
      exitX = entryX + (blockBottom - entryY) / Math.tan(refractedAngle);
    } else {
      // Ray exits through right side
      exitingBottom = false;
      exitX = blockRight;
      exitY = potentialExitY;
    }

    this.drawRay(ctx, entryX, entryY, exitX, exitY, this.colors.refracted, 3, true);

    // Normal at exit (horizontal for right exit, vertical for bottom exit)
    if (exitingBottom) {
      this.drawNormal(ctx, exitX, exitY - 60, exitX, exitY + 60);
    } else {
      this.drawNormal(ctx, exitX - 60, exitY, exitX + 60, exitY);
    }

    // Exit refraction (different calculation for bottom exit)
    var sinExit = (this.n_glass / this.n_air) * Math.sin(refractedAngle);
    var exitAngle = Math.asin(Math.min(sinExit, 1.0));

    // Exit ray
    var outLen = 200;
    var outEndX, outEndY;
    if (exitingBottom) {
      // Exiting bottom - ray goes downward
      outEndX = exitX + Math.tan(exitAngle) * outLen;
      outEndY = exitY + outLen;
    } else {
      // Exiting right - ray goes to the right
      outEndX = exitX + outLen;
      outEndY = exitY + Math.tan(exitAngle) * outLen;
    }

    this.drawRay(ctx, exitX, exitY, outEndX, outEndY, this.colors.refracted, 3, true);

    // Angle arcs at entry
    this.drawAngleArcHorizontal(ctx, entryX, entryY, angleRad, 40, this.colors.incoming, true);
    this.drawAngleArcHorizontal(ctx, entryX, entryY, refractedAngle, 40, this.colors.refracted, false);

    // Angle text at entry
    this.drawLabel(ctx, entryX - 55, entryY - 30, Math.round(this.angle) + '\u00B0', this.colors.incoming, 13);
    this.drawLabel(ctx, entryX + 55, entryY + 30, Math.round(refractedAngle * 180 / Math.PI) + '\u00B0', this.colors.refracted, 13);

    // Angle arcs at exit
    this.drawAngleArcHorizontal(ctx, exitX, exitY, refractedAngle, 35, this.colors.refracted, true);
    this.drawAngleArcHorizontal(ctx, exitX, exitY, exitAngle, 35, 'rgba(179,136,255,0.6)', false);

    // Angle text at exit
    this.drawLabel(ctx, exitX - 50, exitY - 25, Math.round(refractedAngle * 180 / Math.PI) + '\u00B0', this.colors.refracted, 12);
    this.drawLabel(ctx, exitX + 50, exitY + 25, Math.round(exitAngle * 180 / Math.PI) + '\u00B0', 'rgba(179,136,255,0.6)', 12);

    // Ray labels
    this.drawLabel(ctx, (inSX + entryX) / 2, (inSY + entryY) / 2 - 16, 'Incoming ray', this.colors.incoming, 13);
    this.drawLabel(ctx, (exitX + outEndX) / 2, (exitY + outEndY) / 2 - 16, 'Refracted ray', this.colors.refracted, 13);

    // Speed note inside glass
    this.drawLabel(ctx, blockLeft + blockWidth / 2, blockBottom - 20, 'Light slows down in glass', 'rgba(179,136,255,0.7)', 11);

    // Info box
    this.drawInfoBox(ctx, w - 20, 20, 'right',
      'Refraction through Glass',
      'Light bends toward the normal when entering\nglass (slows down), then bends away when\nexiting (speeds up). n(glass) = 1.5');
  }

  /* ==========================================================
     WATER SURFACE MODE
     ========================================================== */

  drawWaterSurface(ctx, w, h) {
    var surfaceY = h * 0.42;
    var time = this.elapsedTime;

    // Air region
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(0, 0, w, surfaceY);

    // Water region
    var waterGrad = ctx.createLinearGradient(0, surfaceY, 0, h);
    waterGrad.addColorStop(0, 'rgba(0, 100, 200, 0.15)');
    waterGrad.addColorStop(1, 'rgba(0, 60, 140, 0.25)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, surfaceY, w, h - surfaceY);

    // Animated water surface line (smooth sine wave using time-based delta)
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.6)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var x = 0; x <= w; x += 2) {
      var waveY = surfaceY + Math.sin(x * 0.02 + time / 800) * 3
                            + Math.sin(x * 0.035 + time / 600) * 1.5;
      if (x === 0) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();

    // Labels
    this.drawLabel(ctx, 50, surfaceY - 30, 'AIR', 'rgba(255,255,255,0.4)', 14);
    this.drawLabel(ctx, 50, surfaceY + 40, 'WATER (n=1.33)', 'rgba(79,195,247,0.6)', 14);

    // Hit point
    var hitX = w * 0.45;

    // Normal line
    this.drawNormal(ctx, hitX, surfaceY - 150, hitX, surfaceY + 150);

    // Incoming ray
    var angleRad = this.angle * Math.PI / 180;
    var inLen = 220;
    var inStartX = hitX - Math.sin(angleRad) * inLen;
    var inStartY = surfaceY - Math.cos(angleRad) * inLen;

    this.drawFlashlight(ctx, inStartX, inStartY, hitX, surfaceY);
    this.drawRay(ctx, inStartX, inStartY, hitX, surfaceY, this.colors.incoming, 3.5, true);

    // Refracted ray (bends toward normal in water)
    var sinRefracted = (this.n_air / this.n_water) * Math.sin(angleRad);
    var refractedAngle = Math.asin(Math.min(sinRefracted, 1.0));

    var refLen = 200;
    var refEndX = hitX + Math.sin(refractedAngle) * refLen;
    var refEndY = surfaceY + Math.cos(refractedAngle) * refLen;

    this.drawRay(ctx, hitX, surfaceY, refEndX, refEndY, this.colors.refracted, 3, true);

    // Partial reflection (faint)
    var partialRefLen = 140;
    var partRefEndX = hitX + Math.sin(angleRad) * partialRefLen;
    var partRefEndY = surfaceY - Math.cos(angleRad) * partialRefLen;
    this.drawRay(ctx, hitX, surfaceY, partRefEndX, partRefEndY, this.colors.reflected, 1.5, true, 0.35);

    // Draw the "straw in water" visual on the right
    this.drawStrawInWater(ctx, w * 0.75, surfaceY, refractedAngle, angleRad);

    // Angle arcs
    this.drawAngleArc(ctx, hitX, surfaceY, -Math.PI / 2, -Math.PI / 2 + angleRad, 45, this.colors.incoming);
    this.drawAngleArc(ctx, hitX, surfaceY, Math.PI / 2, Math.PI / 2 - refractedAngle, 45, this.colors.refracted);

    // Angle labels
    this.drawLabel(ctx, hitX - 55, surfaceY - 55, this.angle + '\u00B0', this.colors.incoming, 13);
    this.drawLabel(ctx, hitX + 55, surfaceY + 55, Math.round(refractedAngle * 180 / Math.PI) + '\u00B0', this.colors.refracted, 13);

    // Ray labels
    this.drawLabel(ctx, (inStartX + hitX) / 2 - 20, (inStartY + surfaceY) / 2 - 12, 'Incoming ray', this.colors.incoming, 13);
    this.drawLabel(ctx, (refEndX + hitX) / 2 + 25, (refEndY + surfaceY) / 2 - 8, 'Refracted ray', this.colors.refracted, 13);

    // Info box
    this.drawInfoBox(ctx, w - 20, 20, 'right',
      'Refraction in Water',
      'Light bends toward the normal when entering\nwater because it slows down. n(water) = 1.33\nThis is why a straw looks "broken" in a glass!');
  }

  /* ==========================================================
     DARK SURFACE MODE
     ========================================================== */

  drawDarkSurface(ctx, w, h) {
    var surfaceY = h * 0.6;
    var hitX = w * 0.45;
    var time = this.elapsedTime;

    // Dark surface
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 2;
    this.roundRect(ctx, hitX - 140, surfaceY, 280, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Label
    this.drawLabel(ctx, hitX, surfaceY + 50, 'DARK SURFACE', '#ff5252', 14);

    // Normal line
    this.drawNormal(ctx, hitX, surfaceY - 180, hitX, surfaceY + 8);

    // Incoming ray
    var angleRad = this.angle * Math.PI / 180;
    var inLen = 260;
    var inStartX = hitX - Math.sin(angleRad) * inLen;
    var inStartY = surfaceY - Math.cos(angleRad) * inLen;

    this.drawFlashlight(ctx, inStartX, inStartY, hitX, surfaceY);

    // Full brightness incoming ray
    this.drawRay(ctx, inStartX, inStartY, hitX, surfaceY, this.colors.incoming, 3.5, true);

    // Tiny faint reflected ray (most light absorbed)
    var refLen = 80;
    var refEndX = hitX + Math.sin(angleRad) * refLen;
    var refEndY = surfaceY - Math.cos(angleRad) * refLen;
    this.drawRay(ctx, hitX, surfaceY, refEndX, refEndY, this.colors.reflected, 1.5, true, 0.25);
    this.drawLabel(ctx, refEndX + 10, refEndY - 5, 'Tiny reflection', 'rgba(79,195,247,0.5)', 11);

    // Absorption burst at hit point
    this.drawAbsorbedBurst(ctx, hitX, surfaceY, time);

    // Heat waves (time-based smooth animation)
    this.drawHeatWaves(ctx, hitX, surfaceY, time);

    // Ray label
    this.drawLabel(ctx, (inStartX + hitX) / 2 - 30, (inStartY + surfaceY) / 2 - 12, 'Incoming ray', this.colors.incoming, 13);

    // Info box
    this.drawInfoBox(ctx, w - 20, 20, 'right',
      'Absorption',
      'Dark surfaces absorb most of the light energy\nand convert it to heat. Very little light is\nreflected, which is why dark objects appear dark!');
  }

  /* ==========================================================
     PRISM MODE
     ========================================================== */

  drawPrism(ctx, w, h) {
    var cx = w * 0.42;
    var cy = h * 0.5;
    var prismSize = Math.min(w, h) * 0.28;

    // Prism triangle (equilateral, pointing up)
    var topX = cx;
    var topY = cy - prismSize * 0.7;
    var blX = cx - prismSize * 0.7;
    var blY = cy + prismSize * 0.45;
    var brX = cx + prismSize * 0.7;
    var brY = cy + prismSize * 0.45;

    // Draw prism
    ctx.fillStyle = 'rgba(180, 200, 255, 0.08)';
    ctx.strokeStyle = 'rgba(180, 200, 255, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(blX, blY);
    ctx.lineTo(brX, brY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // PRISM label
    this.drawLabel(ctx, cx, cy + 10, 'PRISM', 'rgba(180,200,255,0.5)', 14);

    // Entry point on the left face (halfway down)
    var entryT = 0.5;
    var entryX = topX + (blX - topX) * entryT;
    var entryY = topY + (blY - topY) * entryT;

    // Incoming ray from the LEFT (horizontal with minimal angle variation)
    var inLen = 200;
    var angleRad = this.angle * Math.PI / 180;
    var angleOffset = Math.sin(angleRad) * 5; // Very small vertical offset to avoid interference
    var inStartX = entryX - inLen;
    var inStartY = entryY + angleOffset;

    // Draw flashlight
    this.drawFlashlight(ctx, inStartX, inStartY, entryX, entryY);

    // Incoming white ray
    this.drawRay(ctx, inStartX, inStartY, entryX, entryY, '#ffffff', 4, true);
    this.drawLabel(ctx, (inStartX + entryX) / 2 - 20, (inStartY + entryY) / 2 - 16, 'White light', '#ffffff', 13);

    // Exit point on the right face
    var exitT = 0.55;
    var exitBaseX = topX + (brX - topX) * exitT;
    var exitBaseY = topY + (brY - topY) * exitT;

    // Refracted ray inside prism
    this.drawRay(ctx, entryX, entryY, exitBaseX, exitBaseY, 'rgba(255,255,255,0.4)', 3, false);

    // Rainbow rays exiting
    var rainbowColors = this.colors.rainbow;
    var colorNames = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet'];
    var numRays = rainbowColors.length;

    // Base exit angle - point rays downward and to the right (no circling back)
    var baseExitAngle = Math.atan2(1, 2); // About 26.6 degrees down from horizontal

    for (var i = 0; i < numRays; i++) {
      // Red bends least, violet bends most
      var spread = (i / (numRays - 1)) * 0.35 - 0.08;
      var rayAngle = baseExitAngle + spread + (this.angle - 45) * 0.003;

      var rayLen = 220;
      var exitOffsetY = (i - numRays / 2) * 4;
      var rayStartX = exitBaseX;
      var rayStartY = exitBaseY + exitOffsetY;
      var rayEndX = rayStartX + Math.cos(rayAngle) * rayLen;
      var rayEndY = rayStartY + Math.sin(rayAngle) * rayLen;

      this.drawRay(ctx, rayStartX, rayStartY, rayEndX, rayEndY, rainbowColors[i], 2.5, true);

      // Label first, middle, last
      if (i === 0 || i === 3 || i === numRays - 1) {
        this.drawLabel(ctx, rayEndX + 8, rayEndY, colorNames[i], rainbowColors[i], 11);
      }
    }

    // Info box
    this.drawInfoBox(ctx, w - 20, 20, 'right',
      'Prism: Dispersion',
      'White light contains all colors. Each color\nbends at a slightly different angle because\neach travels at a slightly different speed.\nRed bends least, violet bends most.');
  }

  /* ==========================================================
     DRAWING HELPERS
     ========================================================== */

  drawRay(ctx, x1, y1, x2, y2, color, lineWidth, withGlow, alpha) {
    ctx.save();
    if (alpha !== undefined) {
      ctx.globalAlpha = alpha;
    }

    // Glow effect
    if (withGlow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Arrowhead at 70% along the ray
    var arrowPos = 0.7;
    var ax = x1 + (x2 - x1) * arrowPos;
    var ay = y1 + (y2 - y1) * arrowPos;
    var angle = Math.atan2(y2 - y1, x2 - x1);
    var arrowSize = 10;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(angle) * arrowSize, ay + Math.sin(angle) * arrowSize);
    ctx.lineTo(ax + Math.cos(angle + 2.5) * arrowSize, ay + Math.sin(angle + 2.5) * arrowSize);
    ctx.lineTo(ax + Math.cos(angle - 2.5) * arrowSize, ay + Math.sin(angle - 2.5) * arrowSize);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawNormal(ctx, x1, y1, x2, y2) {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = this.colors.normal;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // "Normal" label near the top
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Normal', x1 + 6, y1 + 14);
    ctx.restore();
  }

  drawLabel(ctx, x, y, text, color, fontSize) {
    ctx.save();
    ctx.font = '700 ' + fontSize + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Background for readability
    var metrics = ctx.measureText(text);
    var tw = metrics.width + 12;
    var th = fontSize + 8;
    ctx.fillStyle = 'rgba(10, 16, 32, 0.7)';
    this.roundRect(ctx, x - tw / 2, y - th / 2, tw, th, 4);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawFlashlight(ctx, x, y, targetX, targetY) {
    var angle = Math.atan2(targetY - y, targetX - x);
    var bodyLen = 50;
    var bodyW = 18;
    var headLen = 20;
    var headW = 26;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Body
    ctx.fillStyle = this.colors.flashlight;
    ctx.strokeStyle = this.colors.flashlightRim;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, -bodyLen, -bodyW / 2, bodyLen, bodyW, 5);
    ctx.fill();
    ctx.stroke();

    // Head (wider)
    ctx.fillStyle = '#777';
    ctx.strokeStyle = '#aaa';
    this.roundRect(ctx, 0, -headW / 2, headLen, headW, 4);
    ctx.fill();
    ctx.stroke();

    // Lens glow
    ctx.fillStyle = 'rgba(255, 215, 64, 0.6)';
    ctx.beginPath();
    ctx.arc(headLen, 0, headW / 2 - 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSurfaceRect(ctx, x, y, w, h, strokeColor, fillColor) {
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  drawMirrorHatch(ctx, x, y, w, h) {
    // Diagonal hatching lines to indicate a mirror
    ctx.save();
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.3)';
    ctx.lineWidth = 1;
    for (var i = 0; i < w; i += 12) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + h, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAngleArc(ctx, cx, cy, startAngle, endAngle, radius, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (startAngle < endAngle) {
      ctx.arc(cx, cy, radius, startAngle, endAngle);
    } else {
      ctx.arc(cx, cy, radius, endAngle, startAngle);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawAngleArcHorizontal(ctx, cx, cy, angleRad, radius, color, isAbove) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isAbove) {
      ctx.arc(cx, cy, radius, Math.PI, Math.PI + angleRad);
    } else {
      ctx.arc(cx, cy, radius, 0, angleRad);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawHeatWaves(ctx, hitX, surfaceY, time) {
    ctx.save();
    var timeS = time / 1000; // Convert to seconds for smooth sin
    var waveCount = 5;

    for (var i = 0; i < waveCount; i++) {
      var offsetX = (i - waveCount / 2) * 30;
      var phase = timeS * 1.2 + i * 0.8;
      // Cyclic rise using modulo for smooth looping
      var cyclePos = (phase % 3) / 3; // 0 to 1
      var riseY = cyclePos * 60;
      var opacity = Math.max(0, 1 - cyclePos);

      ctx.strokeStyle = 'rgba(255, 82, 82, ' + (opacity * 0.7) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      var baseX = hitX + offsetX;
      var baseY = surfaceY - 20 - riseY;
      // Smooth sinusoidal wave shape using time
      var waveAmp = 6 + Math.sin(time / 400 + i) * 2;
      ctx.moveTo(baseX - waveAmp, baseY);
      ctx.quadraticCurveTo(baseX - waveAmp / 2, baseY - 8, baseX, baseY);
      ctx.quadraticCurveTo(baseX + waveAmp / 2, baseY + 8, baseX + waveAmp, baseY);
      ctx.stroke();
    }

    // Pulsing "HEAT" label (smooth sin-based animation)
    var heatOpacity = 0.5 + Math.sin(time / 500) * 0.3;
    var heatBob = Math.sin(time / 1000) * 10;
    ctx.fillStyle = 'rgba(255, 82, 82, ' + heatOpacity + ')';
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEAT', hitX, surfaceY - 80 - heatBob);

    ctx.restore();
  }

  drawAbsorbedBurst(ctx, x, y, time) {
    ctx.save();
    var timeS = time / 1000;
    var burstRadius = 15 + Math.sin(timeS * 3) * 4;
    var burstCount = 8;

    ctx.strokeStyle = 'rgba(255, 82, 82, 0.6)';
    ctx.lineWidth = 2;

    for (var i = 0; i < burstCount; i++) {
      var angle = (i / burstCount) * Math.PI * 2;
      var innerR = burstRadius * 0.4;
      var outerR = burstRadius;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * innerR, y + Math.sin(angle) * innerR - 4);
      ctx.lineTo(x + Math.cos(angle) * outerR, y + Math.sin(angle) * outerR - 4);
      ctx.stroke();
    }

    // "ABSORBED" label
    ctx.fillStyle = '#ff5252';
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ABSORBED', x, y - 30);

    ctx.restore();
  }

  drawStrawInWater(ctx, cx, surfaceY, refAngle, airAngle) {
    // Draw a small glass with a "broken" straw
    var glassW = 60;
    var glassH = 100;
    var glassX = cx - glassW / 2;
    var glassY = surfaceY - 30;

    ctx.save();

    // Glass outline
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(glassX, glassY);
    ctx.lineTo(glassX - 5, glassY + glassH);
    ctx.lineTo(glassX + glassW + 5, glassY + glassH);
    ctx.lineTo(glassX + glassW, glassY);
    ctx.stroke();

    // Water fill in glass
    var waterY = glassY + 20;
    ctx.fillStyle = 'rgba(0, 100, 200, 0.2)';
    ctx.beginPath();
    ctx.moveTo(glassX, waterY);
    ctx.lineTo(glassX - 4, glassY + glassH);
    ctx.lineTo(glassX + glassW + 4, glassY + glassH);
    ctx.lineTo(glassX + glassW, waterY);
    ctx.closePath();
    ctx.fill();

    // Straw in air (above water surface)
    var strawTopX = cx + 15;
    var strawTopY = glassY - 10;
    var strawWaterX = cx + 5;
    var strawWaterY = waterY;

    ctx.strokeStyle = '#ff8080';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(strawTopX, strawTopY);
    ctx.lineTo(strawWaterX, strawWaterY);
    ctx.stroke();

    // Straw in water (offset to show refraction illusion)
    var strawBottomX = cx - 2;
    var strawBottomY = glassY + glassH - 10;

    ctx.beginPath();
    ctx.moveTo(strawWaterX - 4, strawWaterY);
    ctx.lineTo(strawBottomX, strawBottomY);
    ctx.stroke();

    // Label
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('"Broken" straw', cx, glassY + glassH + 16);

    ctx.restore();
  }

  drawInfoBox(ctx, x, y, align, title, body) {
    ctx.save();

    var padding = 14;
    var maxLineWidth = 280;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    var titleWidth = ctx.measureText(title).width;

    ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
    var lines = body.split('\n');
    var bodyWidth = 0;
    for (var i = 0; i < lines.length; i++) {
      var lw = ctx.measureText(lines[i]).width;
      if (lw > bodyWidth) bodyWidth = lw;
    }

    var boxW = Math.min(Math.max(titleWidth, bodyWidth) + padding * 2, maxLineWidth + padding * 2);
    var lineH = 17;
    var boxH = padding + 20 + lines.length * lineH + padding;

    var boxX = align === 'right' ? x - boxW : x;
    var boxY = y;

    // Background
    ctx.fillStyle = 'rgba(15, 23, 41, 0.85)';
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.3)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.fillStyle = '#4fc3f7';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, boxX + padding, boxY + padding);

    // Body lines
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '400 12px "Segoe UI", system-ui, sans-serif';
    for (var j = 0; j < lines.length; j++) {
      ctx.fillText(lines[j], boxX + padding, boxY + padding + 22 + j * lineH);
    }

    ctx.restore();
  }

  /* ---------- Utility ---------- */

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
}
