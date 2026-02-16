/* ============================================
   VIRTUAL INSTRUMENT LAB SIMULATION
   Day 9: The Science of Music
   Sound & Light Waves - Teacher Presentation
   ============================================ */

class InstrumentsSim {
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

    // String parameters (slider values normalized 0-1)
    this.stringLength = 0.5;   // 0 = short, 1 = long
    this.stringTension = 0.5;  // 0 = loose, 1 = tight
    this.stringThickness = 0;  // 0 = thin, 1 = medium, 2 = thick (discrete steps)

    // Wave type
    this.waveType = 'sawtooth'; // sine, sawtooth, square, triangle

    // Calculated frequency
    this.frequency = 440;

    // Animation state
    this.animFrame = null;
    this.time = 0;

    // Pluck animation
    this.pluckActive = false;
    this.pluckTime = 0;
    this.pluckDuration = 2.0; // seconds of visible vibration
    this.pluckAmplitude = 0;

    // Waveform display (oscilloscope)
    this.wavePhase = 0;

    // Note names for frequency display
    this.noteFrequencies = [
      { note: 'C3',  freq: 130.81 },
      { note: 'D3',  freq: 146.83 },
      { note: 'E3',  freq: 164.81 },
      { note: 'F3',  freq: 174.61 },
      { note: 'G3',  freq: 196.00 },
      { note: 'A3',  freq: 220.00 },
      { note: 'B3',  freq: 246.94 },
      { note: 'C4',  freq: 261.63 },
      { note: 'D4',  freq: 293.66 },
      { note: 'E4',  freq: 329.63 },
      { note: 'F4',  freq: 349.23 },
      { note: 'G4',  freq: 392.00 },
      { note: 'A4',  freq: 440.00 },
      { note: 'B4',  freq: 493.88 },
      { note: 'C5',  freq: 523.25 },
      { note: 'D5',  freq: 587.33 },
      { note: 'E5',  freq: 659.25 },
      { note: 'F5',  freq: 698.46 },
      { note: 'G5',  freq: 783.99 },
      { note: 'A5',  freq: 880.00 }
    ];

    // Colors
    this.colorString = '#4fc3f7';
    this.colorStringVibrating = '#00e5ff';
    this.colorWaveform = '#b388ff';
    this.colorBg = '#0a0f1e';

    // Initialize
    this.setupCanvas();
    this.recalcFrequency();

    // Handle resize
    this.resizeObserver = new ResizeObserver(() => {
      this.setupCanvas();
    });
    this.resizeObserver.observe(this.canvas.parentElement);

    // Start animation loop
    this.animate();
  }

  /* ---------- Canvas Setup ---------- */
  setupCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx = this.canvas.getContext('2d');
    this.ctx.scale(dpr, dpr);
  }

  /* ---------- Frequency Calculation ---------- */
  recalcFrequency() {
    // Physics-inspired frequency calculation
    // Higher tension = higher frequency
    // Shorter string = higher frequency
    // Thicker string = lower frequency

    // Base frequency range: 130 Hz (low C3) to 880 Hz (high A5)
    const minFreq = 130;
    const maxFreq = 880;

    // Length factor: short (0) = high freq, long (1) = low freq
    const lengthFactor = 1.0 - this.stringLength; // invert: shorter = higher

    // Tension factor: loose (0) = low freq, tight (1) = high freq
    const tensionFactor = this.stringTension;

    // Thickness factor: thin (0) = high, medium (1) = mid, thick (2) = low
    const thicknessFactor = 1.0 - (this.stringThickness / 2); // 0->1, 1->0.5, 2->0

    // Combine factors (weighted)
    const combined = (lengthFactor * 0.45) + (tensionFactor * 0.35) + (thicknessFactor * 0.20);

    // Map to frequency with slight exponential curve for more musical feel
    const t = Math.pow(combined, 1.3);
    this.frequency = minFreq + (maxFreq - minFreq) * t;

    // Clamp
    this.frequency = Math.max(minFreq, Math.min(maxFreq, this.frequency));
  }

  /* ---------- Note Name Lookup ---------- */
  getNoteName() {
    let closest = this.noteFrequencies[0];
    let minDiff = Math.abs(this.frequency - closest.freq);

    for (let i = 1; i < this.noteFrequencies.length; i++) {
      const diff = Math.abs(this.frequency - this.noteFrequencies[i].freq);
      if (diff < minDiff) {
        minDiff = diff;
        closest = this.noteFrequencies[i];
      }
    }

    return closest.note;
  }

  getPitchDescription() {
    if (this.frequency < 220) return 'Low pitch';
    if (this.frequency < 440) return 'Medium pitch';
    return 'High pitch';
  }

  getWaveTypeName() {
    const names = {
      'sine': 'Sine (Pure Tone)',
      'sawtooth': 'Sawtooth (String-like)',
      'square': 'Square (Electronic)',
      'triangle': 'Triangle (Flute-like)'
    };
    return names[this.waveType] || this.waveType;
  }

  /* ---------- Audio: Pluck ---------- */
  pluck() {
    // Initialize audio context on first user gesture
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Resume if suspended (browser autoplay policy)
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    // Stop any existing oscillator
    this.stopAudio();

    // Create new oscillator
    this.oscillator = this.audioCtx.createOscillator();
    this.oscillator.type = this.waveType;
    this.oscillator.frequency.setValueAtTime(this.frequency, this.audioCtx.currentTime);

    // Create gain node for pluck envelope
    this.gainNode = this.audioCtx.createGain();
    const now = this.audioCtx.currentTime;

    // Pluck envelope: quick attack, medium decay
    this.gainNode.gain.setValueAtTime(0, now);
    this.gainNode.gain.linearRampToValueAtTime(0.35, now + 0.02);  // fast attack
    this.gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.8); // decay over 1.8s

    // Connect oscillator -> gain -> destination
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);

    // Start and auto-stop
    this.oscillator.start(now);
    this.oscillator.stop(now + 2.0);

    this.oscillator.onended = () => {
      this.isPlaying = false;
      try {
        this.oscillator.disconnect();
        this.gainNode.disconnect();
      } catch (e) { /* already disconnected */ }
      this.oscillator = null;
      this.gainNode = null;
    };

    this.isPlaying = true;

    // Start pluck animation
    this.pluckActive = true;
    this.pluckTime = 0;
    this.pluckAmplitude = 1.0;
  }

  stopAudio() {
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) { /* already stopped */ }
      this.oscillator = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch (e) { /* already disconnected */ }
      this.gainNode = null;
    }
    this.isPlaying = false;
  }

  /* ---------- Setters for Controls ---------- */
  setStringLength(val) {
    this.stringLength = val;
    this.recalcFrequency();
    // Update live audio if playing
    if (this.oscillator && this.audioCtx) {
      this.oscillator.frequency.setTargetAtTime(this.frequency, this.audioCtx.currentTime, 0.03);
    }
  }

  setStringTension(val) {
    this.stringTension = val;
    this.recalcFrequency();
    if (this.oscillator && this.audioCtx) {
      this.oscillator.frequency.setTargetAtTime(this.frequency, this.audioCtx.currentTime, 0.03);
    }
  }

  setStringThickness(val) {
    this.stringThickness = val;
    this.recalcFrequency();
    if (this.oscillator && this.audioCtx) {
      this.oscillator.frequency.setTargetAtTime(this.frequency, this.audioCtx.currentTime, 0.03);
    }
  }

  setWaveType(type) {
    this.waveType = type;
    if (this.oscillator) {
      this.oscillator.type = type;
    }
  }

  /* ---------- Animation Loop ---------- */
  animate() {
    const dt = 1 / 60; // ~60fps
    this.time += dt;

    // Update pluck animation
    if (this.pluckActive) {
      this.pluckTime += dt;
      // Exponential decay
      this.pluckAmplitude = Math.exp(-this.pluckTime * 2.5);
      if (this.pluckTime >= this.pluckDuration) {
        this.pluckActive = false;
        this.pluckAmplitude = 0;
      }
    }

    // Update waveform phase (slowed for better visualization)
    this.wavePhase += this.frequency * dt * Math.PI * 2 * 0.008;

    this.draw();
    this.animFrame = requestAnimationFrame(() => this.animate());
  }

  /* ---------- Drawing ---------- */
  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (!ctx || w === 0 || h === 0) return;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#0a0f1e');
    bgGrad.addColorStop(1, '#0d1428');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    this.drawGrid(ctx, w, h);

    // Layout: top half for string, bottom half for waveform
    const stringAreaH = h * 0.42;
    const waveAreaY = stringAreaH + 10;
    const waveAreaH = h - waveAreaY - 10;

    // Divider line between areas
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(30, waveAreaY - 5);
    ctx.lineTo(w - 30, waveAreaY - 5);
    ctx.stroke();

    // Draw the string visualization
    this.drawString(ctx, w, stringAreaH);

    // Draw the waveform (oscilloscope)
    this.drawWaveform(ctx, w, waveAreaY, waveAreaH);

    // Draw labels / info
    this.drawLabels(ctx, w, h);
  }

  drawGrid(ctx, w, h) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;

    const gridSize = 40;
    for (let x = gridSize; x < w; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = gridSize; y < h; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  drawString(ctx, w, areaH) {
    const pad = 60;
    const centerY = areaH * 0.55;

    // String endpoints: length determines how wide the string spans
    // At full length (1.0), string spans nearly the full width
    // At short (0.0), string spans about 30%
    const minSpan = 0.3;
    const maxSpan = 0.88;
    const span = minSpan + (maxSpan - minSpan) * this.stringLength;

    const stringLeft = w * (0.5 - span / 2);
    const stringRight = w * (0.5 + span / 2);

    // Draw bridge posts (endpoints)
    const postWidth = 8;
    const postHeight = 50;

    // Left post
    ctx.fillStyle = '#3a4060';
    ctx.strokeStyle = '#5a6080';
    ctx.lineWidth = 2;
    this.roundRect(ctx, stringLeft - postWidth / 2, centerY - postHeight / 2, postWidth, postHeight, 3);
    ctx.fill();
    ctx.stroke();

    // Right post
    this.roundRect(ctx, stringRight - postWidth / 2, centerY - postHeight / 2, postWidth, postHeight, 3);
    ctx.fill();
    ctx.stroke();

    // String thickness visual
    const thicknessWidths = [2.5, 4.5, 7];
    const stringWidth = thicknessWidths[this.stringThickness] || 2.5;

    // Calculate vibration amplitude based on pluck state
    const maxVibrationAmp = Math.min(areaH * 0.28, 60);
    const vibAmp = maxVibrationAmp * this.pluckAmplitude;

    // Number of wave cycles visible on the string depends on frequency
    const waveCycles = 1 + (this.frequency - 130) / (880 - 130) * 3; // 1-4 cycles

    if (this.pluckActive && vibAmp > 0.5) {
      // Draw vibrating string with wave deformation

      // Outer glow
      ctx.save();
      ctx.shadowColor = this.colorStringVibrating;
      ctx.shadowBlur = 15 * this.pluckAmplitude;
      ctx.beginPath();
      ctx.lineWidth = stringWidth + 4;
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.15 * this.pluckAmplitude})`;
      ctx.lineCap = 'round';

      for (let x = stringLeft; x <= stringRight; x += 2) {
        const t = (x - stringLeft) / (stringRight - stringLeft);
        // Envelope: zero at endpoints, max at center
        const envelope = Math.sin(t * Math.PI);
        // Wave shape based on wave type
        const waveVal = this.getWaveValue(t * waveCycles * Math.PI * 2 + this.time * this.frequency * 0.08);
        const y = centerY + waveVal * vibAmp * envelope;

        if (x === stringLeft) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Main vibrating string
      ctx.beginPath();
      ctx.lineWidth = stringWidth;
      ctx.strokeStyle = this.colorStringVibrating;
      ctx.lineCap = 'round';

      for (let x = stringLeft; x <= stringRight; x += 2) {
        const t = (x - stringLeft) / (stringRight - stringLeft);
        const envelope = Math.sin(t * Math.PI);
        const waveVal = this.getWaveValue(t * waveCycles * Math.PI * 2 + this.time * this.frequency * 0.08);
        const y = centerY + waveVal * vibAmp * envelope;

        if (x === stringLeft) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Secondary motion blur string (slight offset)
      ctx.beginPath();
      ctx.lineWidth = stringWidth * 0.6;
      ctx.strokeStyle = `rgba(0, 229, 255, ${0.2 * this.pluckAmplitude})`;
      ctx.lineCap = 'round';

      for (let x = stringLeft; x <= stringRight; x += 2) {
        const t = (x - stringLeft) / (stringRight - stringLeft);
        const envelope = Math.sin(t * Math.PI);
        const waveVal = this.getWaveValue(t * waveCycles * Math.PI * 2 + this.time * this.frequency * 0.08 + Math.PI);
        const y = centerY + waveVal * vibAmp * envelope * 0.5;

        if (x === stringLeft) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else {
      // Draw resting string
      ctx.beginPath();
      ctx.lineWidth = stringWidth;
      ctx.strokeStyle = this.colorString;
      ctx.lineCap = 'round';
      ctx.moveTo(stringLeft, centerY);
      ctx.lineTo(stringRight, centerY);
      ctx.stroke();
    }

    // Labels below string
    const labelY = centerY + maxVibrationAmp + 22;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillText('STRING', w / 2, labelY);

    // Show tension indicator (small arrows)
    if (this.stringTension > 0.6) {
      ctx.fillStyle = 'rgba(105, 240, 174, 0.4)';
      ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('\u2190 tight \u2192', stringRight + 12, centerY - 6);
    } else if (this.stringTension < 0.4) {
      ctx.fillStyle = 'rgba(255, 171, 64, 0.4)';
      ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('\u2192 loose \u2190', stringRight + 12, centerY - 6);
    }
  }

  /* Get wave value based on current wave type for string visualization */
  getWaveValue(phase) {
    switch (this.waveType) {
      case 'sine':
        return Math.sin(phase);
      case 'sawtooth': {
        // Sawtooth wave (band-limited approximation for visual smoothness)
        const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const t = p / (Math.PI * 2);
        return 2 * t - 1;
      }
      case 'square': {
        // Square wave with slight rounding for visual appeal
        const sinVal = Math.sin(phase);
        return sinVal > 0 ? 0.85 : -0.85;
      }
      case 'triangle': {
        // Triangle wave
        const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const t = p / (Math.PI * 2);
        if (t < 0.25) return t * 4;
        if (t < 0.75) return 2 - t * 4;
        return t * 4 - 4;
      }
      default:
        return Math.sin(phase);
    }
  }

  drawWaveform(ctx, w, areaY, areaH) {
    const pad = 50;
    const centerY = areaY + areaH / 2;

    // Section label
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(179, 136, 255, 0.5)';
    ctx.fillText('WAVEFORM', pad, areaY + 4);

    // Wave type label
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(179, 136, 255, 0.4)';
    ctx.fillText(this.getWaveTypeName(), w - pad, areaY + 4);

    // Rest line
    ctx.beginPath();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.moveTo(pad, centerY);
    ctx.lineTo(w - pad, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw waveform
    const amplitude = (areaH * 0.35) * (this.pluckActive ? this.pluckAmplitude : 0.15);
    const drawWidth = w - pad * 2;

    // Number of visible cycles based on frequency
    const minCycles = 3;
    const maxCycles = 12;
    const freqNorm = (this.frequency - 130) / (880 - 130);
    const numCycles = minCycles + (maxCycles - minCycles) * freqNorm;

    // Outer glow
    if (this.pluckActive && this.pluckAmplitude > 0.05) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(179, 136, 255, ${0.12 * this.pluckAmplitude})`;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (let i = 0; i <= drawWidth; i += 2) {
        const t = i / drawWidth;
        const phase = t * numCycles * Math.PI * 2 - this.wavePhase;
        const val = this.getWaveValue(phase);
        const y = centerY + val * amplitude;

        if (i === 0) ctx.moveTo(pad + i, y);
        else ctx.lineTo(pad + i, y);
      }
      ctx.stroke();
    }

    // Main waveform line
    ctx.beginPath();
    const activeAlpha = this.pluckActive ? (0.4 + 0.6 * this.pluckAmplitude) : 0.25;
    ctx.strokeStyle = `rgba(179, 136, 255, ${activeAlpha})`;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (let i = 0; i <= drawWidth; i += 2) {
      const t = i / drawWidth;
      const phase = t * numCycles * Math.PI * 2 - this.wavePhase;
      const val = this.getWaveValue(phase);
      const y = centerY + val * amplitude;

      if (i === 0) ctx.moveTo(pad + i, y);
      else ctx.lineTo(pad + i, y);
    }
    ctx.stroke();

    // Bright core line when actively plucked
    if (this.pluckActive && this.pluckAmplitude > 0.1) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(206, 170, 255, ${0.6 * this.pluckAmplitude})`;
      ctx.lineWidth = 1.5;

      for (let i = 0; i <= drawWidth; i += 2) {
        const t = i / drawWidth;
        const phase = t * numCycles * Math.PI * 2 - this.wavePhase;
        const val = this.getWaveValue(phase);
        const y = centerY + val * amplitude;

        if (i === 0) ctx.moveTo(pad + i, y);
        else ctx.lineTo(pad + i, y);
      }
      ctx.stroke();
    }
  }

  drawLabels(ctx, w, h) {
    const pad = 20;

    // Frequency display (top-left)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    // Frequency value
    ctx.fillStyle = '#ffab40';
    ctx.font = '700 26px "Cascadia Code", "Fira Code", monospace';
    ctx.fillText(Math.round(this.frequency) + ' Hz', pad, pad);

    // Note name
    const noteName = this.getNoteName();
    ctx.fillStyle = '#ffd740';
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(noteName, pad, pad + 32);

    // Pitch description (top-right)
    const pitchDesc = this.getPitchDescription();
    let pitchColor;
    if (this.frequency < 220) pitchColor = '#b388ff';
    else if (this.frequency < 440) pitchColor = '#4fc3f7';
    else pitchColor = '#ffab40';

    ctx.textAlign = 'right';
    ctx.fillStyle = pitchColor;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(pitchDesc, w - pad, pad);

    // Wave type (below pitch)
    ctx.fillStyle = 'rgba(179, 136, 255, 0.6)';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(this.getWaveTypeName(), w - pad, pad + 24);

    // Playing indicator
    if (this.isPlaying) {
      const dotAlpha = 0.5 + 0.5 * Math.sin(this.time * 8);
      ctx.beginPath();
      ctx.fillStyle = `rgba(105, 240, 174, ${dotAlpha})`;
      ctx.arc(w - pad - 4, pad + 52, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#69f0ae';
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('PLAYING', w - pad - 14, pad + 46);
    }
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

  /* ---------- Cleanup ---------- */
  destroy() {
    this.stopAudio();
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
