/* ============================================
   MAIN NAVIGATION & SHARED UTILITIES
   Sound & Light Waves - Teacher Presentation
   ============================================ */

class SlideNavigator {
  constructor() {
    this.currentSlide = 0;
    this.slides = [];
    this.totalSlides = 0;
    this.teacherNotesOpen = false;

    this.init();
  }

  init() {
    this.slides = document.querySelectorAll('.slide');
    this.totalSlides = this.slides.length;

    if (this.totalSlides === 0) return;

    // Show first slide
    this.showSlide(0);

    // Build navigation dots
    this.buildDots();

    // Keyboard navigation
    document.addEventListener('keydown', (e) => this.handleKeyboard(e));

    // Button navigation
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    if (prevBtn) prevBtn.addEventListener('click', () => this.prev());
    if (nextBtn) nextBtn.addEventListener('click', () => this.next());

    // Teacher notes toggle
    const notesToggle = document.querySelector('.teacher-notes-toggle');
    if (notesToggle) {
      notesToggle.addEventListener('click', () => this.toggleTeacherNotes());
    }

    // Update UI
    this.updateNav();
  }

  buildDots() {
    const dotsContainer = document.querySelector('.nav-section-dots');
    if (!dotsContainer) return;

    dotsContainer.innerHTML = '';
    for (let i = 0; i < this.totalSlides; i++) {
      const dot = document.createElement('div');
      dot.className = 'nav-dot' + (i === 0 ? ' active' : '');
      dot.title = this.slides[i].dataset.title || `Section ${i + 1}`;
      dot.addEventListener('click', () => this.goTo(i));
      dotsContainer.appendChild(dot);
    }
  }

  showSlide(index) {
    const prevIndex = this.currentSlide;
    this.slides.forEach((slide, i) => {
      slide.classList.remove('active', 'exit-left');
      if (i < index) slide.classList.add('exit-left');
    });
    this.slides[index].classList.add('active');

    // Trigger any animations on the new slide
    const animElements = this.slides[index].querySelectorAll('.animate-on-enter');
    animElements.forEach((el, i) => {
      el.style.animationDelay = `${i * 0.15}s`;
      el.classList.add('animate-in');
    });

    // Dispatch slidechanged event so simulations can init/resize
    document.dispatchEvent(new CustomEvent('slidechanged', {
      detail: {
        index: index,
        prevIndex: prevIndex,
        slide: this.slides[index],
        title: this.slides[index].dataset.title || ''
      }
    }));

    // Deferred resize so canvases can measure their containers
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 60);
  }

  goTo(index) {
    if (index < 0 || index >= this.totalSlides) return;
    this.currentSlide = index;
    this.showSlide(index);
    this.updateNav();
  }

  next() {
    if (this.currentSlide < this.totalSlides - 1) {
      this.goTo(this.currentSlide + 1);
    }
  }

  prev() {
    if (this.currentSlide > 0) {
      this.goTo(this.currentSlide - 1);
    }
  }

  handleKeyboard(e) {
    // Don't navigate if user is in an input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch(e.key) {
      case 'ArrowRight':
      case ' ':
        e.preventDefault();
        this.next();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        this.prev();
        break;
      case 'Home':
        e.preventDefault();
        this.goTo(0);
        break;
      case 'End':
        e.preventDefault();
        this.goTo(this.totalSlides - 1);
        break;
      case 't':
      case 'T':
        if (!e.ctrlKey && !e.metaKey) {
          this.toggleTeacherNotes();
        }
        break;
    }
  }

  updateNav() {
    // Update dots
    const dots = document.querySelectorAll('.nav-dot');
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === this.currentSlide);
      dot.classList.toggle('completed', i < this.currentSlide);
    });

    // Update section indicator
    const indicator = document.querySelector('.nav-section-indicator');
    if (indicator) {
      indicator.textContent = `${this.currentSlide + 1} / ${this.totalSlides}`;
    }

    // Update prev/next buttons
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    if (prevBtn) {
      prevBtn.disabled = this.currentSlide === 0;
      prevBtn.style.opacity = this.currentSlide === 0 ? '0.3' : '1';
    }
    if (nextBtn) {
      nextBtn.disabled = this.currentSlide === this.totalSlides - 1;
      nextBtn.style.opacity = this.currentSlide === this.totalSlides - 1 ? '0.3' : '1';
    }

    // Update slide title in nav
    const titleEl = document.querySelector('.nav-slide-title');
    if (titleEl && this.slides[this.currentSlide]) {
      titleEl.textContent = this.slides[this.currentSlide].dataset.title || '';
    }
  }

  toggleTeacherNotes() {
    this.teacherNotesOpen = !this.teacherNotesOpen;
    const panel = document.querySelector('.teacher-notes-panel');
    const toggle = document.querySelector('.teacher-notes-toggle');
    if (panel) panel.classList.toggle('open', this.teacherNotesOpen);
    if (toggle) toggle.textContent = this.teacherNotesOpen ? 'X' : 'T';
  }
}

/* ---------- Quiz System ---------- */
class QuizManager {
  static reveal(button, isCorrect, explanation) {
    const container = button.closest('.quiz-answers') || button.parentElement;
    const allButtons = container.querySelectorAll('.btn-answer');

    // Disable all buttons
    allButtons.forEach(btn => {
      btn.disabled = true;
      btn.style.cursor = 'default';
    });

    // Mark correct/incorrect
    if (isCorrect) {
      button.classList.add('correct');
    } else {
      button.classList.add('incorrect');
      // Highlight the correct one
      allButtons.forEach(btn => {
        if (btn.dataset.correct === 'true') btn.classList.add('correct');
      });
    }

    // Show result
    const resultEl = container.parentElement.querySelector('.quiz-result');
    if (resultEl) {
      resultEl.classList.add('visible');
      resultEl.classList.add(isCorrect ? 'correct-result' : 'incorrect-result');
      resultEl.innerHTML = isCorrect
        ? `<div>That's right!</div>${explanation ? `<div class="quiz-explanation">${explanation}</div>` : ''}`
        : `<div>Not quite!</div>${explanation ? `<div class="quiz-explanation">${explanation}</div>` : ''}`;
    }
  }

  static createPoll(containerId, question, options, correctIndex, explanation) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const letters = ['A', 'B', 'C', 'D'];
    let html = `<div class="quiz-container">
      <div class="quiz-question">${question}</div>
      <div class="quiz-answers">`;

    options.forEach((opt, i) => {
      const isCorrect = i === correctIndex;
      html += `<button class="btn btn-secondary btn-answer"
        data-correct="${isCorrect}"
        onclick="QuizManager.reveal(this, ${isCorrect}, '${(explanation || '').replace(/'/g, "\\'")}')">
        <span class="answer-letter">${letters[i]}</span>
        ${opt}
      </button>`;
    });

    html += `</div><div class="quiz-result"></div></div>`;
    container.innerHTML = html;
  }

  static createDiscussion(containerId, question, hints) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `<div class="discussion-prompt">
      <div class="discussion-icon">&#128172;</div>
      <div class="discussion-question">${question}</div>`;

    if (hints) {
      html += `<div class="discussion-hint">
        <span class="reveal-trigger" onclick="this.classList.toggle('open'); this.nextElementSibling.classList.toggle('open');">Click to reveal discussion points</span>
        <div class="reveal-content">
          <div style="padding: 12px 0; text-align: left; font-size: 1.1rem; color: var(--text-secondary);">${hints}</div>
        </div>
      </div>`;
    }

    html += `</div>`;
    container.innerHTML = html;
  }
}

/* ---------- Utility Functions ---------- */

// Create a high-DPI canvas with zero-dimension guards
function createHiDPICanvas(canvas) {
  const parent = canvas.parentElement;
  if (!parent) return { ctx: canvas.getContext('2d'), width: 300, height: 150 };

  const rect = parent.getBoundingClientRect();
  const w = rect.width || 300;
  const h = rect.height || 150;
  const dpr = window.devicePixelRatio || 1;

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  return { ctx, width: w, height: h };
}

// Debounced resize handler
function onResize(callback) {
  let timeout;
  window.addEventListener('resize', () => {
    clearTimeout(timeout);
    timeout = setTimeout(callback, 200);
  });
}

// Lerp
function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Map value from one range to another
function mapRange(value, inMin, inMax, outMin, outMax) {
  return outMin + (outMax - outMin) * ((value - inMin) / (inMax - inMin));
}

// HSL to CSS string
function hsl(h, s, l, a = 1) {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

/* ---------- Initialize on DOM ready ---------- */
let slideNav;
document.addEventListener('DOMContentLoaded', () => {
  slideNav = new SlideNavigator();
});
