/* ============================================
   MORSE CODE SIMULATION
   Day 8: Sending Messages with Waves
   Sound & Light Waves - Teacher Presentation
   ============================================ */

class MorseCodeSim {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.ctx = null;
    this.width = 0;
    this.height = 0;

    // Active / lifecycle
    this.isActive = false;

    // Morse code lookup table (A-Z, 0-9, space)
    this.MORSE = {
      'A': '.-',    'B': '-...',  'C': '-.-.',  'D': '-..',
      'E': '.',     'F': '..-.',  'G': '--.',   'H': '....',
      'I': '..',    'J': '.---',  'K': '-.-',   'L': '.-..',
      'M': '--',    'N': '-.',    'O': '---',   'P': '.--.',
      'Q': '--.-',  'R': '.-.',   'S': '...',   'T': '-',
      'U': '..-',   'V': '...-',  'W': '.--',   'X': '-..-',
      'Y': '-.--',  'Z': '--..',
      '0': '-----', '1': '.----', '2': '..---', '3': '...--',
      '4': '....-', '5': '.....', '6': '-....', '7': '--...',
      '8': '---..', '9': '----.',
      ' ': ' '
    };

    // Reverse lookup for decoding
    this.DECODE = {};
    for (const [letter, code] of Object.entries(this.MORSE)) {
      if (letter !== ' ') {
        this.DECODE[code] = letter;
      }
    }

    // Timing constants (milliseconds)
    this.DOT_DURATION = 100;
    this.DASH_DURATION = 300;
    this.SYMBOL_GAP = 100;   // gap between dots/dashes within a letter
    this.LETTER_GAP = 300;   // gap between letters
    this.WORD_GAP = 700;     // gap between words

    // Audio state
    this.audioCtx = null;
    this.isPlaying = false;
    this.playbackTimer = null;
    this.playbackQueue = [];
    this.currentQueueIndex = -1;

    // Encoded message state
    this.currentText = '';
    this.currentMorse = '';
    this.morseLetters = [];   // array of { letter, morse } objects
    this.highlightIndex = -1; // which letter is currently playing

    // Wave signal data for canvas drawing
    this.signalData = [];     // array of { type, startX, endX, letterIndex }
    this.playheadX = -1;      // current playback position on wave

    // Secret messages for classroom decoding
    this.secretMessages = [
      { morse: '... --- ...', answer: 'SOS' },
      { morse: '.... . .-.. .--.', answer: 'HELP' },
      { morse: '.-- .- ...- . ...', answer: 'WAVES' },
      { morse: '.-.. .. --. .... -', answer: 'LIGHT' },
      { morse: '... --- ..- -. -..', answer: 'SOUND' },
      { morse: '.... . .-.. .-.. ---', answer: 'HELLO' }
    ];
    this.activeSecret = null;
    this.secretRevealed = false;

    // Delta-time animation
    this.animFrame = null;
    this.lastFrameTime = 0;
    this.time = 0;

    // Colors
    this.COLOR_DOT = '#00e5ff';
    this.COLOR_DASH = '#b388ff';
    this.COLOR_WAVE = '#4fc3f7';
    this.COLOR_BG = 'rgba(10, 15, 30, 0.95)';
    this.COLOR_PLAYHEAD = '#69f0ae';

    // Initialize canvas
    this.setupCanvas();

    // ResizeObserver for auto-resize
    this._resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(() => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => this.setupCanvas(), 100);
      });
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    // Fallback resize via window event
    this._onWindowResize = () => {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => this.setupCanvas(), 200);
    };
    window.addEventListener('resize', this._onWindowResize);

    // Activate and start animation
    this.activate();
  }

  /* ---------- Lifecycle ---------- */
  activate() {
    if (this.isActive) return;
    this.isActive = true;
    this.lastFrameTime = performance.now();
    this.animate();
  }

  deactivate() {
    this.isActive = false;
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
  }

  /* ---------- Canvas Setup ---------- */
  setupCanvas() {
    if (!this.canvas || !this.canvas.parentElement) return;

    const rect = this.canvas.parentElement.getBoundingClientRect();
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

    // Recalculate signal data if we have a message
    if (this.currentMorse) {
      this.buildSignalData();
    }
  }

  /* ---------- Audio Setup ---------- */
  initAudio() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  /* ---------- Encode Text to Morse ---------- */
  encode(text) {
    this.stopPlayback();
    this.activeSecret = null;
    this.secretRevealed = false;

    this.currentText = text.toUpperCase().replace(/[^A-Z0-9 ]/g, '');
    this.morseLetters = [];
    this.currentMorse = '';

    const morseWords = [];
    const words = this.currentText.split(' ');

    for (let wi = 0; wi < words.length; wi++) {
      const word = words[wi];
      const morseChars = [];
      for (const ch of word) {
        const morse = this.MORSE[ch];
        if (morse) {
          this.morseLetters.push({ letter: ch, morse: morse });
          morseChars.push(morse);
        }
      }
      if (morseChars.length > 0) {
        morseWords.push(morseChars.join(' '));
      }
      // Add a space marker between words (not after the last)
      if (wi < words.length - 1) {
        this.morseLetters.push({ letter: ' ', morse: ' ' });
      }
    }

    this.currentMorse = morseWords.join('   ');
    this.highlightIndex = -1;
    this.playheadX = -1;

    this.buildSignalData();
    return this.currentMorse;
  }

  /* ---------- Build Signal Wave Data ---------- */
  buildSignalData() {
    this.signalData = [];
    const padding = 40;
    const availableWidth = this.width - padding * 2;

    if (availableWidth < 10) return;

    // Calculate total time units
    // dot = 1, dash = 3, symbolGap = 1, letterGap = 3, wordGap = 7
    let totalUnits = 0;

    for (let i = 0; i < this.morseLetters.length; i++) {
      const item = this.morseLetters[i];
      if (item.letter === ' ') {
        totalUnits += 7;
        continue;
      }
      for (let j = 0; j < item.morse.length; j++) {
        const sym = item.morse[j];
        if (sym === '.') totalUnits += 1;
        else if (sym === '-') totalUnits += 3;
        if (j < item.morse.length - 1) totalUnits += 1;
      }
      const nextItem = this.morseLetters[i + 1];
      if (nextItem && nextItem.letter !== ' ') {
        totalUnits += 3;
      }
    }

    if (totalUnits === 0) return;

    const unitWidth = availableWidth / totalUnits;
    let x = padding;

    for (let i = 0; i < this.morseLetters.length; i++) {
      const item = this.morseLetters[i];
      if (item.letter === ' ') {
        const w = 7 * unitWidth;
        this.signalData.push({ type: 'wordGap', startX: x, endX: x + w, letterIndex: i });
        x += w;
        continue;
      }
      for (let j = 0; j < item.morse.length; j++) {
        const sym = item.morse[j];
        if (sym === '.') {
          const w = 1 * unitWidth;
          this.signalData.push({ type: 'dot', startX: x, endX: x + w, letterIndex: i });
          x += w;
        } else if (sym === '-') {
          const w = 3 * unitWidth;
          this.signalData.push({ type: 'dash', startX: x, endX: x + w, letterIndex: i });
          x += w;
        }
        if (j < item.morse.length - 1) {
          const w = 1 * unitWidth;
          this.signalData.push({ type: 'symbolGap', startX: x, endX: x + w, letterIndex: i });
          x += w;
        }
      }
      const nextItem = this.morseLetters[i + 1];
      if (nextItem && nextItem.letter !== ' ') {
        const w = 3 * unitWidth;
        this.signalData.push({ type: 'letterGap', startX: x, endX: x + w, letterIndex: i });
        x += w;
      }
    }
  }

  /* ---------- Audio Playback ---------- */
  play() {
    if (this.isPlaying || this.morseLetters.length === 0) return;

    // Create AudioContext on first play (Chrome autoplay policy)
    this.initAudio();
    this.isPlaying = true;
    this.highlightIndex = 0;
    this.currentQueueIndex = 0;

    // Build playback queue
    this.playbackQueue = [];

    for (let i = 0; i < this.morseLetters.length; i++) {
      const item = this.morseLetters[i];
      if (item.letter === ' ') {
        this.playbackQueue.push({ action: 'pause', duration: this.WORD_GAP, letterIndex: i });
        continue;
      }
      for (let j = 0; j < item.morse.length; j++) {
        const sym = item.morse[j];
        if (sym === '.') {
          this.playbackQueue.push({ action: 'beep', duration: this.DOT_DURATION, letterIndex: i });
        } else if (sym === '-') {
          this.playbackQueue.push({ action: 'beep', duration: this.DASH_DURATION, letterIndex: i });
        }
        if (j < item.morse.length - 1) {
          this.playbackQueue.push({ action: 'pause', duration: this.SYMBOL_GAP, letterIndex: i });
        }
      }
      const nextItem = this.morseLetters[i + 1];
      if (nextItem && nextItem.letter !== ' ') {
        this.playbackQueue.push({ action: 'pause', duration: this.LETTER_GAP, letterIndex: i });
      }
    }

    this.playNext();
  }

  playNext() {
    if (this.currentQueueIndex >= this.playbackQueue.length) {
      this.stopPlayback();
      return;
    }

    const item = this.playbackQueue[this.currentQueueIndex];
    this.highlightIndex = item.letterIndex;
    this.updatePlayhead();

    if (item.action === 'beep') {
      this.playBeep(item.duration, () => {
        this.currentQueueIndex++;
        if (this.isPlaying) {
          this.playNext();
        }
      });
    } else {
      this.playbackTimer = setTimeout(() => {
        this.currentQueueIndex++;
        if (this.isPlaying) {
          this.playNext();
        }
      }, item.duration);
    }
  }

  playBeep(duration, callback) {
    if (!this.audioCtx) {
      // Fallback if no audio context - just wait the duration
      this.playbackTimer = setTimeout(() => { if (callback) callback(); }, duration);
      return;
    }

    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(700, this.audioCtx.currentTime);

    // Smooth gain ramps to avoid clicks
    const now = this.audioCtx.currentTime;
    const durSec = duration / 1000;
    const rampTime = 0.01;

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.25, now + rampTime);
    gain.gain.setValueAtTime(0.25, now + durSec - rampTime);
    gain.gain.linearRampToValueAtTime(0, now + durSec);

    osc.connect(gain);
    gain.connect(this.audioCtx.destination);

    osc.start(now);
    osc.stop(now + durSec + 0.02);

    this.playbackTimer = setTimeout(() => {
      osc.disconnect();
      gain.disconnect();
      if (callback) callback();
    }, duration);
  }

  updatePlayhead() {
    if (this.currentQueueIndex >= 0 && this.currentQueueIndex < this.signalData.length) {
      const seg = this.signalData[this.currentQueueIndex];
      this.playheadX = (seg.startX + seg.endX) / 2;
    }
  }

  stopPlayback() {
    this.isPlaying = false;
    if (this.playbackTimer) {
      clearTimeout(this.playbackTimer);
      this.playbackTimer = null;
    }
    this.currentQueueIndex = -1;
    this.playheadX = -1;
    this.highlightIndex = -1;
  }

  /* ---------- Secret Message ---------- */
  loadSecret() {
    this.stopPlayback();
    const idx = Math.floor(Math.random() * this.secretMessages.length);
    this.activeSecret = this.secretMessages[idx];
    this.secretRevealed = false;

    // Parse the secret to populate morseLetters for playback
    this.currentText = this.activeSecret.answer;
    this.currentMorse = this.activeSecret.morse;
    this.morseLetters = [];

    const morseWords = this.activeSecret.morse.split('   ');
    let charIdx = 0;

    for (let w = 0; w < morseWords.length; w++) {
      const symbols = morseWords[w].trim().split(' ');
      for (const sym of symbols) {
        if (sym.length > 0 && charIdx < this.activeSecret.answer.length) {
          // Skip any spaces in the answer text to align with non-space letters
          while (charIdx < this.activeSecret.answer.length && this.activeSecret.answer[charIdx] === ' ') {
            this.morseLetters.push({ letter: ' ', morse: ' ' });
            charIdx++;
          }
          if (charIdx < this.activeSecret.answer.length) {
            this.morseLetters.push({ letter: this.activeSecret.answer[charIdx], morse: sym });
            charIdx++;
          }
        }
      }
      // Word gap
      if (w < morseWords.length - 1) {
        this.morseLetters.push({ letter: ' ', morse: ' ' });
        if (charIdx < this.activeSecret.answer.length && this.activeSecret.answer[charIdx] === ' ') {
          charIdx++;
        }
      }
    }

    this.buildSignalData();
    return this.activeSecret;
  }

  revealSecret() {
    this.secretRevealed = true;
  }

  /* ---------- Decode Morse to Text ---------- */
  decodeMorse(morseString) {
    const words = morseString.trim().split(/\s{3,}/);
    const decoded = words.map(word => {
      const letters = word.split(' ');
      return letters.map(code => this.DECODE[code] || '?').join('');
    });
    return decoded.join(' ');
  }

  /* ---------- Get Chart Data (for building reference sidebar) ---------- */
  getChartData() {
    const data = [];
    for (const [letter, code] of Object.entries(this.MORSE)) {
      if (letter !== ' ') {
        data.push({ letter: letter, code: code });
      }
    }
    return data;
  }

  /* ---------- Animation Loop (delta-time) ---------- */
  animate(timestamp) {
    if (!this.isActive) return;

    if (!timestamp) timestamp = performance.now();

    const delta = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;

    // Clamp delta to avoid huge jumps when tab is backgrounded
    const dt = Math.min(delta, 0.1);
    this.time += dt;

    this.draw();
    this.animFrame = requestAnimationFrame((ts) => this.animate(ts));
  }

  /* ---------- Drawing ---------- */
  draw() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    if (!ctx || w === 0 || h === 0) return;

    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = this.COLOR_BG;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    this.drawGrid(ctx, w, h);

    if (this.signalData.length === 0) {
      this.drawEmptyState(ctx, w, h);
      return;
    }

    // Signal waveform
    this.drawSignalWave(ctx, w, h);

    // Playhead
    if (this.isPlaying && this.playheadX > 0) {
      this.drawPlayhead(ctx, w, h);
    }

    // Status indicator
    this.drawStatus(ctx, w, h);
  }

  drawGrid(ctx, w, h) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;

    const hLines = 6;
    for (let i = 1; i < hLines; i++) {
      const y = (h / hLines) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const vLines = 12;
    for (let i = 1; i < vLines; i++) {
      const x = (w / vLines) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  drawEmptyState(ctx, w, h) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Type a message above and press Encode to see the signal wave', w / 2, h / 2);

    // Decorative SOS demo
    const demoY = h / 2 + 40;
    const demoSymbols = ['.', '.', '.', ' ', '-', '-', '-', ' ', '.', '.', '.'];
    let demoX = w / 2 - 120;

    ctx.globalAlpha = 0.15;
    for (const sym of demoSymbols) {
      if (sym === '.') {
        ctx.fillStyle = this.COLOR_DOT;
        ctx.beginPath();
        ctx.arc(demoX, demoY, 6, 0, Math.PI * 2);
        ctx.fill();
        demoX += 20;
      } else if (sym === '-') {
        ctx.fillStyle = this.COLOR_DASH;
        const barW = 30;
        ctx.fillRect(demoX - barW / 2, demoY - 5, barW, 10);
        demoX += 40;
      } else {
        demoX += 16;
      }
    }
    ctx.globalAlpha = 1;
  }

  drawSignalWave(ctx, w, h) {
    const centerY = h * 0.5;
    const pulseHeight = h * 0.3;
    const baselineY = centerY + pulseHeight / 2 + 10;
    const topY = baselineY - pulseHeight;

    // Dashed baseline
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.moveTo(20, baselineY);
    ctx.lineTo(w - 20, baselineY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Digital signal path (on/off style)
    ctx.beginPath();
    ctx.strokeStyle = this.COLOR_WAVE;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    let started = false;
    for (const seg of this.signalData) {
      const isHigh = (seg.type === 'dot' || seg.type === 'dash');

      if (!started) {
        ctx.moveTo(seg.startX, baselineY);
        started = true;
      }

      if (isHigh) {
        ctx.lineTo(seg.startX, baselineY);
        ctx.lineTo(seg.startX + 1, topY);
        ctx.lineTo(seg.endX - 1, topY);
        ctx.lineTo(seg.endX, baselineY);
      } else {
        ctx.lineTo(seg.startX, baselineY);
        ctx.lineTo(seg.endX, baselineY);
      }
    }
    ctx.stroke();

    // Filled pulse rectangles - dots cyan, dashes purple
    for (const seg of this.signalData) {
      const isHigh = (seg.type === 'dot' || seg.type === 'dash');
      if (!isHigh) continue;

      const isActiveSeg = this.isPlaying && this.signalData[this.currentQueueIndex] === seg;

      const color = seg.type === 'dot' ? this.COLOR_DOT : this.COLOR_DASH;
      const alpha = isActiveSeg ? 0.5 : 0.15;

      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(seg.startX + 1, topY, seg.endX - seg.startX - 2, pulseHeight);
      ctx.globalAlpha = 1;

      // Dot/dash symbol labels below baseline
      if (seg.endX - seg.startX > 8) {
        ctx.fillStyle = color;
        ctx.font = '700 11px "Cascadia Code", "Fira Code", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const label = seg.type === 'dot' ? '\u00B7' : '\u2014';
        ctx.fillText(label, (seg.startX + seg.endX) / 2, baselineY + 6);
      }
    }

    // Letter labels and morse codes above the waveform
    let lastLetterIndex = -1;
    for (const seg of this.signalData) {
      if (seg.letterIndex !== lastLetterIndex && this.morseLetters[seg.letterIndex]) {
        const item = this.morseLetters[seg.letterIndex];
        if (item.letter !== ' ') {
          const letterSegs = this.signalData.filter(s => s.letterIndex === seg.letterIndex);
          const startX = letterSegs[0].startX;
          const endX = letterSegs[letterSegs.length - 1].endX;
          const midX = (startX + endX) / 2;

          const isHighlighted = this.highlightIndex === seg.letterIndex;

          // Active letter highlighted green during playback
          ctx.fillStyle = isHighlighted ? '#69f0ae' : 'rgba(255, 255, 255, 0.5)';
          ctx.font = (isHighlighted ? '700' : '600') + ' 16px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(item.letter, midX, topY - 8);

          // Morse code string above the letter
          ctx.fillStyle = isHighlighted ? 'rgba(105, 240, 174, 0.7)' : 'rgba(255, 255, 255, 0.3)';
          ctx.font = '500 11px "Cascadia Code", "Fira Code", monospace';
          ctx.fillText(item.morse, midX, topY - 26);
        }
        lastLetterIndex = seg.letterIndex;
      }
    }
  }

  drawPlayhead(ctx, w, h) {
    const x = this.playheadX;

    // Animated green playhead sweep
    ctx.beginPath();
    ctx.strokeStyle = this.COLOR_PLAYHEAD;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(this.time * 8);
    ctx.moveTo(x, 20);
    ctx.lineTo(x, h - 20);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Glow
    const gradient = ctx.createRadialGradient(x, h * 0.5, 0, x, h * 0.5, 40);
    gradient.addColorStop(0, 'rgba(105, 240, 174, 0.2)');
    gradient.addColorStop(1, 'rgba(105, 240, 174, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - 40, 0, 80, h);
  }

  drawStatus(ctx, w, h) {
    const padding = 16;

    if (this.isPlaying) {
      // TRANSMITTING indicator
      ctx.fillStyle = '#69f0ae';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('TRANSMITTING', w - padding, padding);

      // Animated pulsing dot
      const dotAlpha = 0.4 + 0.6 * Math.sin(this.time * 8);
      ctx.beginPath();
      ctx.fillStyle = 'rgba(105, 240, 174, ' + dotAlpha + ')';
      ctx.arc(w - padding - 105, padding + 7, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.signalData.length > 0) {
      // READY indicator
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('READY', w - padding, padding);
    }
  }

  /* ---------- Cleanup ---------- */
  destroy() {
    this.deactivate();
    this.stopPlayback();

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }

    if (this._onWindowResize) {
      window.removeEventListener('resize', this._onWindowResize);
      this._onWindowResize = null;
    }

    if (this._resizeTimer) {
      clearTimeout(this._resizeTimer);
      this._resizeTimer = null;
    }

    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }

    this.canvas = null;
    this.ctx = null;
  }
}
