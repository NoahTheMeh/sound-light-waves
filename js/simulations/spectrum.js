/* ============================================
   ELECTROMAGNETIC SPECTRUM EXPLORER
   Day 5: Light Waves — Introduction to Light
   Sound & Light Waves - Grades 5/6
   ============================================ */

class SpectrumSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = null;
    this.width = 0;
    this.height = 0;

    // Marker position (0-1 normalized across full spectrum)
    this.markerPos = 0.5; // Start in the visible range
    this.isDragging = false;

    // Animation state
    this.animationId = null;
    this.isActive = false;
    this.lastTimestamp = 0;
    this.time = 0;

    // Layout regions (calculated on resize)
    this.infoAreaY = 0;
    this.infoAreaH = 0;
    this.waveAreaY = 0;
    this.waveAreaH = 0;
    this.factAreaY = 0;
    this.factAreaH = 0;
    this.spectrumBarY = 0;
    this.spectrumBarH = 0;
    this.labelAreaY = 0;
    this.detailsAreaY = 0;
    this.padding = 40;

    // EM Spectrum sections (normalized 0-1 positions)
    // Visible light is expanded to ~30% of the bar so individual colors are distinguishable
    this.sections = [
      { name: 'Radio Waves',   start: 0.000, end: 0.100, color: '#3a7bd5', textColor: '#5ca0f2' },
      { name: 'Microwaves',    start: 0.100, end: 0.190, color: '#00897b', textColor: '#4db6ac' },
      { name: 'Infrared',      start: 0.190, end: 0.300, color: '#c62828', textColor: '#ef5350' },
      { name: 'Visible Light', start: 0.300, end: 0.620, color: null,      textColor: '#ffffff' },
      { name: 'Ultraviolet',   start: 0.620, end: 0.730, color: '#6a1b9a', textColor: '#ab47bc' },
      { name: 'X-rays',        start: 0.730, end: 0.860, color: '#1565c0', textColor: '#42a5f5' },
      { name: 'Gamma Rays',    start: 0.860, end: 1.000, color: '#4a148c', textColor: '#9c27b0' }
    ];

    // Visible light boundaries within the bar
    this.visibleStart = 0.300;
    this.visibleEnd = 0.620;

    // Fun facts for each section
    this.funFacts = {
      'Radio Waves':   'Radio waves can be longer than a football field! They carry music, TV signals, and Wi-Fi to your devices.',
      'Microwaves':    'Microwaves heat your food by making water molecules vibrate super fast -- about 2.5 billion times per second!',
      'Infrared':      'Your body gives off infrared light as heat! TV remotes use it too -- most phone cameras can actually see IR light.',
      'Visible Light': 'This is the only part of the spectrum our eyes can see -- and it contains every color of the rainbow!',
      'Ultraviolet':   'UV light from the sun causes sunburns! Bees and butterflies can actually see UV patterns on flowers.',
      'X-rays':        'X-rays pass through skin and muscle but are blocked by bones -- that is how doctors see inside you!',
      'Gamma Rays':    'Gamma rays are the most energetic waves in the universe! They come from exploding stars and are used to treat cancer.'
    };

    // Wavelength data for each section (approximate, for display)
    this.wavelengthData = {
      'Radio Waves':   { min: '1 m',      max: '100+ km',  display: '~100 m',       waveScale: 1.0  },
      'Microwaves':    { min: '1 mm',     max: '1 m',      display: '~10 cm',       waveScale: 0.7  },
      'Infrared':      { min: '700 nm',   max: '1 mm',     display: '~10 \u00B5m',  waveScale: 0.45 },
      'Visible Light': { min: '380 nm',   max: '700 nm',   display: '~550 nm',      waveScale: 0.25 },
      'Ultraviolet':   { min: '10 nm',    max: '380 nm',   display: '~100 nm',      waveScale: 0.15 },
      'X-rays':        { min: '0.01 nm',  max: '10 nm',    display: '~1 nm',        waveScale: 0.08 },
      'Gamma Rays':    { min: '<0.01 nm', max: '0.01 nm',  display: '<0.01 nm',     waveScale: 0.04 }
    };

    // Frequency data
    this.frequencyData = {
      'Radio Waves':   'Up to 300 MHz',
      'Microwaves':    '300 MHz - 300 GHz',
      'Infrared':      '300 GHz - 430 THz',
      'Visible Light': '430 THz - 790 THz',
      'Ultraviolet':   '790 THz - 30 PHz',
      'X-rays':        '30 PHz - 30 EHz',
      'Gamma Rays':    '> 30 EHz'
    };

    // Background color
    this.colorBg = '#0f1729';

    // ResizeObserver reference for cleanup
    this.resizeObserver = null;

    // Bound event handlers for cleanup
    this._onMouseDown = (e) => this.onPointerDown(e);
    this._onMouseMove = (e) => this.onPointerMove(e);
    this._onMouseUp = () => this.onPointerUp();
    this._onTouchStart = (e) => this.onTouchStart(e);
    this._onTouchMove = (e) => this.onTouchMove(e);
    this._onTouchEnd = () => this.onPointerUp();

    this.init();
  }

  init() {
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.resize();

    // Set up ResizeObserver for auto-resize
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.canvas.parentElement);

    // Mouse events
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mouseup', this._onMouseUp);
    this.canvas.addEventListener('mouseleave', this._onMouseUp);

    // Touch events
    this.canvas.addEventListener('touchstart', this._onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this._onTouchEnd);

    // Cursor is pointer across the entire canvas
    this.canvas.style.cursor = 'pointer';

    // Activate and start animation
    this.activate();
  }

  // ---- Lifecycle ----

  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastTimestamp = 0;
    this.animate(0);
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

    if (this.canvas) {
      this.canvas.removeEventListener('mousedown', this._onMouseDown);
      this.canvas.removeEventListener('mousemove', this._onMouseMove);
      this.canvas.removeEventListener('mouseup', this._onMouseUp);
      this.canvas.removeEventListener('mouseleave', this._onMouseUp);
      this.canvas.removeEventListener('touchstart', this._onTouchStart);
      this.canvas.removeEventListener('touchmove', this._onTouchMove);
      this.canvas.removeEventListener('touchend', this._onTouchEnd);
    }
  }

  // ---- Resize ----

  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;

    const wrapper = this.canvas.parentElement;
    const rect = wrapper.getBoundingClientRect();

    // Null/zero-dimension guards
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = window.devicePixelRatio || 1;

    this.width = rect.width;
    this.height = rect.height;

    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = this.width + 'px';
    this.canvas.style.height = this.height + 'px';

    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);

    // Calculate layout regions (top to bottom)
    this.padding = Math.max(24, Math.min(40, this.width * 0.03));
    const pad = this.padding;

    // 1) Info area (wave name) at top
    this.infoAreaY = pad * 0.5;
    this.infoAreaH = Math.max(55, this.height * 0.14);

    // 2) Wave visualization area
    this.waveAreaY = this.infoAreaY + this.infoAreaH;
    this.waveAreaH = Math.max(100, this.height * 0.30);

    // 3) Fun fact area
    this.factAreaY = this.waveAreaY + this.waveAreaH + 6;
    this.factAreaH = Math.max(40, this.height * 0.10);

    // 4) Spectrum bar
    this.spectrumBarY = this.factAreaY + this.factAreaH + 8;
    this.spectrumBarH = Math.max(40, Math.min(60, this.height * 0.11));

    // 5) Section labels below bar
    this.labelAreaY = this.spectrumBarY + this.spectrumBarH + 4;

    // 6) Details area at bottom (wavelength/frequency)
    this.detailsAreaY = this.labelAreaY + Math.max(36, this.height * 0.08);
  }

  // ---- Pointer handling ----

  getCanvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  posToMarker(x) {
    const pad = this.padding;
    const barLeft = pad;
    const barRight = this.width - pad;
    return Math.max(0, Math.min(1, (x - barLeft) / (barRight - barLeft)));
  }

  onPointerDown(e) {
    const pos = this.getCanvasPos(e);
    this.isDragging = true;
    this.markerPos = this.posToMarker(pos.x);
  }

  onPointerMove(e) {
    // Cursor is always pointer (set in init)
    if (!this.isDragging) return;
    const pos = this.getCanvasPos(e);
    this.markerPos = this.posToMarker(pos.x);
  }

  onPointerUp() {
    this.isDragging = false;
  }

  onTouchStart(e) {
    e.preventDefault();
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      const pos = this.getCanvasPos(touch);
      this.isDragging = true;
      this.markerPos = this.posToMarker(pos.x);
    }
  }

  onTouchMove(e) {
    e.preventDefault();
    if (!this.isDragging || e.touches.length === 0) return;
    const touch = e.touches[0];
    const pos = this.getCanvasPos(touch);
    this.markerPos = this.posToMarker(pos.x);
  }

  // ---- Spectrum helpers ----

  getCurrentSection() {
    for (const s of this.sections) {
      if (this.markerPos >= s.start && this.markerPos < s.end) return s;
    }
    return this.sections[this.sections.length - 1];
  }

  isInVisibleRange() {
    return this.markerPos >= this.visibleStart && this.markerPos <= this.visibleEnd;
  }

  /**
   * Convert wavelength in nm (380-700) to an RGB color.
   * Physics-based with intensity fall-off at edges of visible range.
   */
  wavelengthToColor(nm) {
    let r, g, b;

    if (nm >= 380 && nm < 440) {
      r = -(nm - 440) / (440 - 380);
      g = 0;
      b = 1;
    } else if (nm >= 440 && nm < 490) {
      r = 0;
      g = (nm - 440) / (490 - 440);
      b = 1;
    } else if (nm >= 490 && nm < 510) {
      r = 0;
      g = 1;
      b = -(nm - 510) / (510 - 490);
    } else if (nm >= 510 && nm < 580) {
      r = (nm - 510) / (580 - 510);
      g = 1;
      b = 0;
    } else if (nm >= 580 && nm < 645) {
      r = 1;
      g = -(nm - 645) / (645 - 580);
      b = 0;
    } else if (nm >= 645 && nm <= 700) {
      r = 1;
      g = 0;
      b = 0;
    } else {
      r = 0; g = 0; b = 0;
    }

    // Intensity fall-off at edges of visible range
    let factor = 1.0;
    if (nm >= 380 && nm < 420) {
      factor = 0.3 + 0.7 * (nm - 380) / (420 - 380);
    } else if (nm > 650 && nm <= 700) {
      factor = 0.3 + 0.7 * (700 - nm) / (700 - 650);
    }

    r = Math.round(255 * r * factor);
    g = Math.round(255 * g * factor);
    b = Math.round(255 * b * factor);

    return { r, g, b, css: `rgb(${r}, ${g}, ${b})` };
  }

  // Map marker position within visible section to wavelength in nm
  getVisibleWavelength() {
    const t = (this.markerPos - this.visibleStart) / (this.visibleEnd - this.visibleStart);
    // Map 0-1 to 700nm (red, left) down to 380nm (violet, right)
    return 700 - t * (700 - 380);
  }

  getVisibleColorName(nm) {
    if (nm >= 640) return 'Red';
    if (nm >= 590) return 'Orange';
    if (nm >= 570) return 'Yellow';
    if (nm >= 495) return 'Green';
    if (nm >= 450) return 'Blue';
    if (nm >= 420) return 'Indigo';
    return 'Violet';
  }

  getWavelengthDisplay() {
    const section = this.getCurrentSection();
    if (section.name === 'Visible Light') {
      const nm = this.getVisibleWavelength();
      return Math.round(nm) + ' nm';
    }
    return this.wavelengthData[section.name].display;
  }

  // Get wave scale (wavelength for the sine wave visualization)
  getWaveScale() {
    const section = this.getCurrentSection();
    if (section.name === 'Visible Light') {
      const nm = this.getVisibleWavelength();
      const t = (nm - 380) / (700 - 380); // 0 = violet, 1 = red
      return 0.15 + t * 0.20; // range 0.15 to 0.35
    }
    return this.wavelengthData[section.name].waveScale;
  }

  // ---- Drawing ----

  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (w <= 0 || h <= 0) return;

    const section = this.getCurrentSection();
    const inVisible = this.isInVisibleRange();

    // Background
    ctx.fillStyle = this.colorBg;
    ctx.fillRect(0, 0, w, h);

    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const col = this.wavelengthToColor(nm);
      const bgGrad = ctx.createRadialGradient(w / 2, h * 0.35, 50, w / 2, h * 0.35, h * 0.8);
      bgGrad.addColorStop(0, `rgba(${col.r}, ${col.g}, ${col.b}, 0.15)`);
      bgGrad.addColorStop(0.5, `rgba(${col.r}, ${col.g}, ${col.b}, 0.06)`);
      bgGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Draw all areas top to bottom
    this.drawInfoArea(ctx, section, inVisible);
    this.drawWaveVisualization(ctx, section, inVisible);
    this.drawFunFact(ctx, section);
    this.drawSpectrumBar(ctx);
    this.drawMarker(ctx);
    this.drawLabels(ctx);
    this.drawDetails(ctx, section, inVisible);
  }

  drawInfoArea(ctx, section, inVisible) {
    const w = this.width;
    const y = this.infoAreaY;
    const centerX = w / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    let displayName = section.name;
    let nameColor = section.textColor;

    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const colorName = this.getVisibleColorName(nm);
      const col = this.wavelengthToColor(nm);
      displayName = colorName + ' Light';
      nameColor = col.css;
    }

    // Large title with glow
    ctx.save();
    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const col = this.wavelengthToColor(nm);
      ctx.shadowColor = `rgba(${col.r}, ${col.g}, ${col.b}, 0.6)`;
      ctx.shadowBlur = 20;
    } else {
      ctx.shadowColor = 'rgba(79, 195, 247, 0.3)';
      ctx.shadowBlur = 15;
    }
    const titleSize = Math.max(24, Math.min(42, w * 0.035));
    ctx.font = `bold ${titleSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = nameColor;
    ctx.fillText(displayName, centerX, y + 6);
    ctx.restore();

    // Sub-label if in visible range
    if (inVisible) {
      ctx.font = `600 ${Math.max(13, titleSize * 0.4)}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('Visible Spectrum', centerX, y + titleSize + 10);
    }
  }

  drawWaveVisualization(ctx, section, inVisible) {
    const w = this.width;
    const pad = this.padding;
    const areaY = this.waveAreaY;
    const areaH = this.waveAreaH;
    const centerY = areaY + areaH / 2;

    // Wave parameters
    const waveScale = this.getWaveScale();
    const waveLength = Math.max(20, w * waveScale);
    const amplitude = areaH * 0.35;
    const speed = 0.002; // Scaled for delta-time

    // Determine wave color
    let waveColor, glowColor;
    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const col = this.wavelengthToColor(nm);
      waveColor = col.css;
      glowColor = `rgba(${col.r}, ${col.g}, ${col.b}, 0.12)`;
    } else {
      waveColor = 'rgba(255, 255, 255, 0.9)';
      glowColor = 'rgba(255, 255, 255, 0.06)';
    }

    // Rest position line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pad, centerY);
    ctx.lineTo(w - pad, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw animated sine wave
    ctx.beginPath();
    const startX = pad;
    const endX = w - pad;

    for (let x = startX; x <= endX; x += 1.5) {
      const phase = (x / waveLength) * Math.PI * 2 + this.time * speed;
      const py = centerY + Math.sin(phase) * amplitude;
      if (x === startX) {
        ctx.moveTo(x, py);
      } else {
        ctx.lineTo(x, py);
      }
    }

    // Glow behind wave
    ctx.save();
    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const col = this.wavelengthToColor(nm);
      ctx.shadowColor = `rgba(${col.r}, ${col.g}, ${col.b}, 0.4)`;
    } else {
      ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
    }
    ctx.shadowBlur = 12;
    ctx.strokeStyle = waveColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Fill beneath wave (subtle glow)
    ctx.lineTo(endX, centerY);
    ctx.lineTo(startX, centerY);
    ctx.closePath();
    ctx.fillStyle = glowColor;
    ctx.fill();

    // Wavelength indicator bracket
    this.drawWavelengthBracket(ctx, centerY, waveLength, amplitude, waveColor);
  }

  drawWavelengthBracket(ctx, centerY, waveLength, amplitude, waveColor) {
    const pad = this.padding;
    const startX = this.width / 2 - waveLength / 2;
    const endX = this.width / 2 + waveLength / 2;

    // Only draw if wavelength is large enough to be visible
    if (waveLength < 30) return;
    if (endX > this.width - pad || startX < pad) return;

    const bracketY = centerY + amplitude + 16;

    ctx.strokeStyle = 'rgba(255, 171, 64, 0.6)';
    ctx.lineWidth = 1.5;

    // Left tick
    ctx.beginPath();
    ctx.moveTo(startX, bracketY - 6);
    ctx.lineTo(startX, bracketY + 6);
    ctx.stroke();

    // Horizontal
    ctx.beginPath();
    ctx.moveTo(startX, bracketY);
    ctx.lineTo(endX, bracketY);
    ctx.stroke();

    // Right tick
    ctx.beginPath();
    ctx.moveTo(endX, bracketY - 6);
    ctx.lineTo(endX, bracketY + 6);
    ctx.stroke();

    // Label
    ctx.fillStyle = 'rgba(255, 171, 64, 0.8)';
    const fontSize = Math.max(11, Math.min(14, this.width * 0.012));
    ctx.font = `bold ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('1 wavelength', (startX + endX) / 2, bracketY + 8);
  }

  drawFunFact(ctx, section) {
    const w = this.width;
    const pad = this.padding;
    const y = this.factAreaY;
    const h = this.factAreaH;

    const fact = this.funFacts[section.name];

    // Subtle background card
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    this.roundRect(ctx, pad, y, w - pad * 2, h, 8);
    ctx.fill();

    // Fun fact text (wrapped)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.max(12, Math.min(16, w * 0.013));
    ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255, 215, 64, 0.9)';

    const maxWidth = w - pad * 4;
    const lines = this.wrapText(ctx, fact, maxWidth);
    const lineHeight = fontSize * 1.4;
    const totalHeight = lines.length * lineHeight;
    const startY = y + (h - totalHeight) / 2 + lineHeight / 2;

    lines.forEach((line, i) => {
      ctx.fillText(line, w / 2, startY + i * lineHeight);
    });
  }

  drawSpectrumBar(ctx) {
    const w = this.width;
    const pad = this.padding;
    const barX = pad;
    const barW = w - pad * 2;
    const barY = this.spectrumBarY;
    const barH = this.spectrumBarH;

    // Draw each section
    for (const section of this.sections) {
      const sx = barX + section.start * barW;
      const sw = (section.end - section.start) * barW;

      if (section.name === 'Visible Light') {
        // Draw as rainbow gradient
        const grad = ctx.createLinearGradient(sx, 0, sx + sw, 0);
        grad.addColorStop(0, '#ff0000');
        grad.addColorStop(0.1, '#ff7700');
        grad.addColorStop(0.2, '#ffff00');
        grad.addColorStop(0.35, '#00ff00');
        grad.addColorStop(0.55, '#0077ff');
        grad.addColorStop(0.7, '#0000ff');
        grad.addColorStop(0.85, '#4b0082');
        grad.addColorStop(1, '#8b00ff');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = section.color;
      }

      // Section rectangle with rounded corners for first/last
      ctx.beginPath();
      if (section === this.sections[0]) {
        this.roundRectSide(ctx, sx, barY, sw, barH, 8, 'left');
      } else if (section === this.sections[this.sections.length - 1]) {
        this.roundRectSide(ctx, sx, barY, sw, barH, 8, 'right');
      } else {
        ctx.rect(sx, barY, sw, barH);
      }
      ctx.fill();

      // Section border
      if (section !== this.sections[this.sections.length - 1]) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1;
        const borderX = sx + sw;
        ctx.beginPath();
        ctx.moveTo(borderX, barY);
        ctx.lineTo(borderX, barY + barH);
        ctx.stroke();
      }
    }

    // Outer border for entire bar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    this.roundRect(ctx, barX, barY, barW, barH, 8);
    ctx.stroke();

    // Visible Light highlight glow
    const visStart = barX + this.visibleStart * barW;
    const visWidth = (this.visibleEnd - this.visibleStart) * barW;

    ctx.save();
    ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(visStart, barY - 2, visWidth, barH + 4);
    ctx.restore();

    // VISIBLE label above the visible section
    const arrowY = barY - 8;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    const fontSize = Math.max(10, Math.min(13, this.width * 0.01));
    ctx.font = `bold ${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('VISIBLE', visStart + visWidth / 2, arrowY);

    // Direction arrows at ends
    ctx.textBaseline = 'middle';
    const arrowFontSize = Math.max(11, Math.min(14, this.width * 0.012));
    ctx.font = `600 ${arrowFontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillText('\u2190 Longer wavelength', barX, barY + barH + arrowFontSize + 4);
    ctx.textAlign = 'right';
    ctx.fillText('Shorter wavelength \u2192', barX + barW, barY + barH + arrowFontSize + 4);
  }

  drawMarker(ctx) {
    const w = this.width;
    const pad = this.padding;
    const barX = pad;
    const barW = w - pad * 2;
    const barY = this.spectrumBarY;
    const barH = this.spectrumBarH;

    const mx = barX + this.markerPos * barW;
    const inVisible = this.isInVisibleRange();

    // Vertical guide line from wave area down to bar
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mx, this.waveAreaY);
    ctx.lineTo(mx, barY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Marker color
    let markerColor;
    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const col = this.wavelengthToColor(nm);
      markerColor = col.css;
    } else {
      markerColor = '#ffffff';
    }

    const triSize = 10;

    ctx.save();
    ctx.shadowColor = markerColor;
    ctx.shadowBlur = 15;
    ctx.fillStyle = markerColor;

    // Top triangle (pointing down into bar)
    ctx.beginPath();
    ctx.moveTo(mx, barY - 2);
    ctx.lineTo(mx - triSize, barY - triSize - 6);
    ctx.lineTo(mx + triSize, barY - triSize - 6);
    ctx.closePath();
    ctx.fill();

    // Bottom triangle (pointing up from below bar)
    ctx.beginPath();
    ctx.moveTo(mx, barY + barH + 2);
    ctx.lineTo(mx - triSize, barY + barH + triSize + 6);
    ctx.lineTo(mx + triSize, barY + barH + triSize + 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Vertical line through bar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, barY);
    ctx.lineTo(mx, barY + barH);
    ctx.stroke();
  }

  drawLabels(ctx) {
    const w = this.width;
    const pad = this.padding;
    const barX = pad;
    const barW = w - pad * 2;
    const barY = this.spectrumBarY;
    const barH = this.spectrumBarH;
    const labelY = barY + barH + 28;

    const currentSection = this.getCurrentSection();
    const fontSize = Math.max(9, Math.min(13, w * 0.01));

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    for (const section of this.sections) {
      const cx = barX + (section.start + section.end) / 2 * barW;
      const isActive = section.name === currentSection.name;

      // Abbreviate labels for small widths
      let label = section.name;
      if (w < 700) {
        const shortNames = {
          'Radio Waves': 'Radio',
          'Microwaves': 'Micro',
          'Infrared': 'IR',
          'Visible Light': 'Visible',
          'Ultraviolet': 'UV',
          'X-rays': 'X-ray',
          'Gamma Rays': 'Gamma'
        };
        label = shortNames[section.name] || section.name;
      }

      if (isActive) {
        ctx.fillStyle = section.textColor;
        ctx.font = `bold ${fontSize + 1}px "Segoe UI", system-ui, sans-serif`;
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
      }
      ctx.fillText(label, cx, labelY);
    }
  }

  drawDetails(ctx, section, inVisible) {
    const w = this.width;
    const pad = this.padding;
    const y = this.detailsAreaY;

    const fontSize = Math.max(12, Math.min(16, w * 0.013));

    // Wavelength and frequency display
    const wlText = 'Wavelength: ' + this.getWavelengthDisplay();
    const freqText = 'Frequency: ' + this.frequencyData[section.name];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `600 ${fontSize}px "Cascadia Code", "Fira Code", monospace`;

    const halfW = w / 2;
    const spacing = Math.min(200, w * 0.15);

    // Wavelength
    ctx.fillStyle = 'rgba(0, 229, 255, 0.8)';
    ctx.fillText(wlText, halfW - spacing, y + 6);

    // Separator
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillText('|', halfW, y + 6);

    // Frequency
    ctx.fillStyle = 'rgba(179, 136, 255, 0.8)';
    ctx.fillText(freqText, halfW + spacing, y + 6);

    // Visible color swatch with exact nm
    if (inVisible) {
      const nm = this.getVisibleWavelength();
      const colorName = this.getVisibleColorName(nm);
      const col = this.wavelengthToColor(nm);

      const swatchSize = Math.max(14, fontSize);
      const swatchX = halfW - 60;
      const swatchY = y + fontSize + 16;

      // Color swatch with glow
      ctx.fillStyle = col.css;
      ctx.save();
      ctx.shadowColor = col.css;
      ctx.shadowBlur = 10;
      this.roundRect(ctx, swatchX, swatchY, swatchSize, swatchSize, 4);
      ctx.fill();
      ctx.restore();

      // Color name + exact nm
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(colorName + ' (' + Math.round(nm) + ' nm)', swatchX + swatchSize + 10, swatchY + 2);
    }
  }

  // ---- Utility ----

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

  roundRectSide(ctx, x, y, w, h, r, side) {
    ctx.beginPath();
    if (side === 'left') {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    } else if (side === 'right') {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
  }

  /**
   * Wrap text to fit within maxWidth. Returns array of lines.
   */
  wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
      const testLine = currentLine + ' ' + words[i];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth) {
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine);
    return lines;
  }

  // ---- Animation Loop (delta-time based) ----

  animate(timestamp) {
    if (!this.isActive) return;

    // Calculate delta time in milliseconds
    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }
    const dt = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;

    // Accumulate time (capped to prevent huge jumps on tab switch)
    this.time += Math.min(dt, 100);

    this.draw();
    this.animationId = requestAnimationFrame((ts) => this.animate(ts));
  }
}
