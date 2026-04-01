/* ============================================================
   BloomWell — app.js
   Module-level state + DOMContentLoaded entry point
   ============================================================ */

'use strict';

/* ── localStorage helper ────────────────────────────────────── */
function lsGet(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded or private browsing — degrade silently */
  }
}

/* ── Module-level state ─────────────────────────────────────── */

// Dark mode — persisted
let darkMode = lsGet('darkMode', false);

// Daily tracker — persisted, keyed by ISO date
const TODAY = new Date().toISOString().slice(0, 10);

const DEFAULT_TRACKER = {
  date:     TODAY,
  water:    0,           // 0–8 glasses
  mood:     null,        // 0–5 index (null = unset)
  exercise: [false, false, false, false, false],  // 5 booleans
  sleep:    7,           // 4–12 hours
};

let trackerState = parseTrackerState(lsGet('trackerState', null));

// Streak — persisted
let streak = lsGet('streak', 0);

// Tips explored — persisted
let tipsExplored = lsGet('tipsExplored', 0);

// Carousel position — in-memory
let carouselIndex = 0;
let carouselTimer = null;

// Chatbot history — in-memory
/** @type {{ role: 'user'|'bot', text: string, timestamp: Date }[]} */
let chatHistory = [];

/* ── Pure functions (exported for testing) ──────────────────── */

/**
 * Parse and validate tracker state from localStorage.
 * Resets to defaults if date doesn't match today or shape is invalid.
 * @param {any} raw
 * @returns {typeof DEFAULT_TRACKER}
 */
function parseTrackerState(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_TRACKER };
  if (raw.date !== TODAY) return { ...DEFAULT_TRACKER };

  return {
    date:     TODAY,
    water:    typeof raw.water === 'number'
                ? Math.min(8, Math.max(0, Math.round(raw.water))) : 0,
    mood:     (raw.mood === null || (typeof raw.mood === 'number' && raw.mood >= 0 && raw.mood <= 5))
                ? raw.mood : null,
    exercise: Array.isArray(raw.exercise) && raw.exercise.length === 5
                ? raw.exercise.map(Boolean) : [false, false, false, false, false],
    sleep:    typeof raw.sleep === 'number'
                ? Math.min(12, Math.max(4, raw.sleep)) : 7,
  };
}

/**
 * Compute wellness score 0–100 from tracker inputs.
 * @param {{ water: number, mood: number|null, exercise: boolean[], sleep: number }} state
 * @returns {number}
 */
function computeWellnessScore(state) {
  const waterScore    = (Math.min(8, Math.max(0, state.water)) / 8) * 25;
  const moodScore     = state.mood !== null
    ? (Math.min(5, Math.max(0, state.mood)) / 5) * 25 : 0;
  const exerciseCount = Array.isArray(state.exercise)
    ? state.exercise.filter(Boolean).length : 0;
  const exerciseScore = (Math.min(5, Math.max(0, exerciseCount)) / 5) * 25;
  const sleepNorm     = (Math.min(12, Math.max(4, state.sleep)) - 4) / (12 - 4);
  const sleepScore    = sleepNorm * 25;

  return Math.round(Math.min(100, Math.max(0, waterScore + moodScore + exerciseScore + sleepScore)));
}

/**
 * Select daily content item by date-based rotation.
 * @param {Date} date
 * @param {string[]} items
 * @returns {string}
 */
function selectDailyContent(date, items) {
  if (!items || items.length === 0) return '';
  return items[date.getDate() % items.length];
}

/**
 * Compute new streak value.
 * @param {number} currentStreak
 * @param {boolean} isConsecutive
 * @returns {number}
 */
function computeStreak(currentStreak, isConsecutive) {
  if (isConsecutive) return currentStreak + 1;
  return 1; // reset to 1 (today counts)
}

/**
 * Format a human-readable streak message.
 * @param {number} streak
 * @returns {string}
 */
function formatStreakMessage(streak) {
  if (streak === 0) return 'Start your streak today!';
  if (streak === 1) return '🌱 Day 1 — great start!';
  if (streak < 7)  return `🔥 ${streak}-day streak — keep going!`;
  if (streak < 30) return `⭐ ${streak}-day streak — you're on fire!`;
  return `🏆 ${streak}-day streak — incredible dedication!`;
}

/* ── Dark mode ──────────────────────────────────────────────── */

function setDarkMode(enabled) {
  darkMode = Boolean(enabled);
  document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  lsSet('darkMode', darkMode);
  const btn = document.getElementById('darkModeToggle');
  if (btn) btn.setAttribute('aria-pressed', String(darkMode));
}

function toggleDarkMode() {
  setDarkMode(!darkMode);
}

function getDarkMode() {
  return darkMode;
}

function initDarkMode() {
  const btn = document.getElementById('darkModeToggle');
  if (btn) {
    btn.addEventListener('click', toggleDarkMode);
  }
}

/* ── Chatbot response map ───────────────────────────────────── */
const CHATBOT_RESPONSES = {
  hello:       'Hi there! I\'m your BloomWell assistant. Ask me about nutrition, sleep, stress, or any wellness topic!',
  hi:          'Hello! How can I support your wellness journey today?',
  hey:         'Hey! Ready to help you bloom. What\'s on your mind?',
  nutrition:   'Good nutrition is the foundation of wellness. Aim for colorful vegetables, lean proteins, whole grains, and healthy fats every day.',
  diet:        'A balanced diet rich in whole foods supports hormonal health, energy, and mood. Try to minimize processed foods and added sugars.',
  food:        'Eating mindfully and choosing nutrient-dense foods can transform how you feel. Focus on variety and balance rather than restriction.',
  sleep:       'Quality sleep is essential for hormonal balance, mood, and immunity. Aim for 7–9 hours and keep a consistent sleep schedule.',
  rest:        'Rest is productive! Your body repairs and regenerates during sleep. A calming bedtime routine can make a big difference.',
  stress:      'Chronic stress affects hormones, digestion, and immunity. Try deep breathing, journaling, or a short walk to reset.',
  anxiety:     'Anxiety is common and manageable. Breathing exercises, mindfulness, and regular movement can help calm your nervous system.',
  exercise:    'Regular movement — even 20–30 minutes daily — boosts mood, energy, and long-term health. Find activities you genuinely enjoy!',
  workout:     'Consistency beats intensity. A mix of cardio, strength, and flexibility work supports overall fitness and hormonal health.',
  yoga:        'Yoga combines movement, breathwork, and mindfulness — a wonderful practice for stress relief and body awareness.',
  water:       'Staying hydrated supports energy, skin health, digestion, and focus. Aim for 8 glasses (about 2 litres) per day.',
  hydration:   'Proper hydration is often overlooked. Start your day with a glass of water and keep a bottle nearby throughout the day.',
  hormones:    'Hormonal balance is influenced by sleep, nutrition, stress, and exercise. Small lifestyle changes can have a big impact.',
  pcos:        'PCOS affects many women. A low-glycaemic diet, regular exercise, and stress management can help manage symptoms.',
  menstrual:   'Tracking your cycle helps you understand your body\'s patterns. Nutrition and rest needs can shift throughout the month.',
  period:      'Period pain can often be eased with heat, gentle movement, magnesium-rich foods, and staying hydrated.',
  menopause:   'Menopause is a natural transition. Strength training, calcium-rich foods, and stress management support this phase.',
  mood:        'Mood is closely tied to sleep, nutrition, movement, and social connection. Small daily habits add up to big emotional shifts.',
  meditation:  'Even 5–10 minutes of meditation daily can reduce stress and improve focus. Apps like Insight Timer are a great start.',
  mindfulness: 'Mindfulness means paying attention to the present moment without judgment. It can be practiced anywhere, anytime.',
  breathing:   'Try the 4-7-8 technique: inhale for 4 seconds, hold for 7, exhale for 8. It activates your parasympathetic nervous system.',
  skin:        'Healthy skin starts from within — hydration, antioxidant-rich foods, quality sleep, and sun protection all play a role.',
  weight:      'Sustainable weight management focuses on nourishing habits rather than restriction. Prioritize energy, strength, and wellbeing.',
  default:     'That\'s a great question! I\'m best at topics like nutrition, sleep, stress, exercise, hormones, and mental wellness. Try asking about one of those!',
};

const KNOWN_KEYWORDS = Object.keys(CHATBOT_RESPONSES).filter(k => k !== 'default');

/**
 * Match a chatbot response to user input.
 * @param {string} input
 * @param {typeof CHATBOT_RESPONSES} responses
 * @returns {string}
 */
function matchChatbotResponse(input, responses = CHATBOT_RESPONSES) {
  if (!input || !input.trim()) return '';
  const lower = input.toLowerCase();
  for (const keyword of Object.keys(responses)) {
    if (keyword === 'default') continue;
    if (lower.includes(keyword)) return responses[keyword];
  }
  return responses.default || '';
}

/* ── Daily Wellness Update — Content Data ───────────────────── */

const DAILY_CONTENT = {
  nutrition: {
    icon: 'fa-apple-whole',
    items: [
      'Fill half your plate with colorful vegetables at every meal.',
      'Choose whole grains like oats, quinoa, and brown rice over refined carbs.',
      'Include a source of protein in every meal to stay fuller longer.',
      'Snack on nuts and seeds for healthy fats and sustained energy.',
      'Limit added sugars — check labels for hidden sugars in sauces and drinks.',
      'Eat iron-rich foods like lentils, spinach, and lean meat to support energy.',
      'Add fermented foods like yogurt or kefir to support gut health.',
      'Drink a glass of water before each meal to aid digestion.',
      'Eat mindfully — slow down and savor each bite without distractions.',
      'Include omega-3 rich foods like salmon, walnuts, and flaxseeds weekly.',
      'Batch-cook grains and legumes on weekends to simplify weekday meals.',
      'Choose whole fruit over juice to get fiber and reduce sugar spikes.',
      'Season food with herbs and spices instead of excess salt.',
      'Eat a rainbow — different colored produce provides different nutrients.',
      'Plan meals ahead to avoid reaching for processed convenience foods.',
    ],
  },
  fitness: {
    icon: 'fa-dumbbell',
    items: [
      'Aim for at least 150 minutes of moderate aerobic activity per week.',
      'Include two strength training sessions weekly to build and maintain muscle.',
      'Stretch for 10 minutes after every workout to improve flexibility.',
      'Take the stairs and walk whenever possible to add movement to your day.',
      'Try a new workout class to keep exercise fun and engaging.',
      'Warm up for 5 minutes before intense exercise to prevent injury.',
      'Rest days are essential — your muscles grow and repair during recovery.',
      'Walk 8,000–10,000 steps daily for cardiovascular and mental health benefits.',
      'Incorporate yoga or pilates to improve core strength and balance.',
      'Listen to your body — modify exercises if you feel pain or discomfort.',
      'Exercise outdoors when possible for a mood and vitamin D boost.',
      'Set small, achievable fitness goals and celebrate each milestone.',
      'Pair strength training with cardio for a well-rounded fitness routine.',
      'Stay consistent — even a 20-minute workout is better than none.',
      'Track your workouts to see progress and stay motivated.',
    ],
  },
  mindfulness: {
    icon: 'fa-brain',
    items: [
      'Start your morning with 5 minutes of deep breathing before checking your phone.',
      'Practice the 4-7-8 breathing technique to calm your nervous system.',
      'Take a mindful walk — notice the sights, sounds, and sensations around you.',
      'Write three things you are grateful for each evening before bed.',
      'Set a daily intention in the morning to guide your focus and energy.',
      'Try a 10-minute guided meditation using a free app like Insight Timer.',
      'When stressed, pause and take three slow, deep breaths before reacting.',
      'Limit social media to specific times of day to reduce mental clutter.',
      'Practice body scan meditation to release tension held in your muscles.',
      'Spend time in nature — even 15 minutes outside reduces cortisol levels.',
      'Journal your thoughts and feelings to process emotions and gain clarity.',
      'Eat one meal per day without screens to practice mindful eating.',
      'Notice negative self-talk and gently reframe it with compassion.',
      'Create a calming bedtime ritual to signal your brain it is time to rest.',
      'Celebrate small wins — acknowledging progress builds positive momentum.',
    ],
  },
  selfCare: {
    icon: 'fa-heart',
    items: [
      'Schedule at least 30 minutes of "me time" into your day, every day.',
      'Establish a consistent sleep schedule — same bedtime and wake time daily.',
      'Stay connected with friends and loved ones for emotional wellbeing.',
      'Say no to commitments that drain your energy without adding value.',
      'Create a morning routine that sets a positive tone for the day.',
      'Take regular breaks from screens to rest your eyes and mind.',
      'Treat yourself to a relaxing bath with Epsom salts to ease muscle tension.',
      'Read a book or listen to a podcast that inspires and uplifts you.',
      'Declutter one small area of your home to create a calmer environment.',
      'Wear sunscreen daily — protecting your skin is an act of self-love.',
      'Laugh often — watch a comedy, share a joke, or play with a pet.',
      'Invest in a hobby that brings you joy and has nothing to do with productivity.',
      'Practice positive affirmations to build confidence and self-worth.',
      'Limit caffeine after 2 pm to protect your sleep quality.',
      'Check in with yourself regularly — ask "how am I really feeling today?"',
    ],
  },
};

/* ── Quotes Carousel ────────────────────────────────────────── */

const QUOTES = [
  { text: 'Take care of your body. It\'s the only place you have to live.', author: 'Jim Rohn' },
  { text: 'Self-care is not self-indulgence, it is self-preservation.', author: 'Audre Lorde' },
  { text: 'You yourself, as much as anybody in the entire universe, deserve your love and affection.', author: 'Buddha' },
  { text: 'Health is not about the weight you lose, but about the life you gain.', author: 'Unknown' },
  { text: 'Nourishing yourself in a way that helps you blossom in the direction you want to go is attainable, and you are worth the effort.', author: 'Deborah Day' },
];

function initCarousel() {
  const track    = document.getElementById('carouselTrack');
  const dotsEl   = document.getElementById('carouselDots');
  const prevBtn  = document.getElementById('carouselPrev');
  const nextBtn  = document.getElementById('carouselNext');
  const carousel = document.getElementById('quotesCarousel');

  if (!track || !dotsEl || !prevBtn || !nextBtn || !carousel) return;

  // Populate slides
  QUOTES.forEach((q, i) => {
    const slide = document.createElement('div');
    slide.className = 'carousel-slide' + (i === 0 ? ' active' : '');
    slide.setAttribute('role', 'tabpanel');
    slide.setAttribute('aria-label', `Quote ${i + 1} of ${QUOTES.length}`);
    slide.innerHTML = `
      <blockquote class="carousel-quote">
        <p class="carousel-quote-text">"${q.text}"</p>
        <footer class="carousel-quote-author">— ${q.author}</footer>
      </blockquote>
    `;
    track.appendChild(slide);
  });

  // Populate dots
  QUOTES.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', `Quote ${i + 1}`);
    dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    dot.addEventListener('click', () => goToSlide(i));
    dotsEl.appendChild(dot);
  });

  function goToSlide(index) {
    const slides = track.querySelectorAll('.carousel-slide');
    const dots   = dotsEl.querySelectorAll('.carousel-dot');

    slides[carouselIndex].classList.remove('active');
    dots[carouselIndex].classList.remove('active');
    dots[carouselIndex].setAttribute('aria-selected', 'false');

    carouselIndex = index;

    slides[carouselIndex].classList.add('active');
    dots[carouselIndex].classList.add('active');
    dots[carouselIndex].setAttribute('aria-selected', 'true');
  }

  function startTimer() {
    carouselTimer = setInterval(() => {
      goToSlide(nextCarouselIndex(carouselIndex, QUOTES.length, 'next'));
    }, 5000);
  }

  function stopTimer() {
    clearInterval(carouselTimer);
    carouselTimer = null;
  }

  prevBtn.addEventListener('click', () => {
    stopTimer();
    goToSlide(nextCarouselIndex(carouselIndex, QUOTES.length, 'prev'));
    startTimer();
  });

  nextBtn.addEventListener('click', () => {
    stopTimer();
    goToSlide(nextCarouselIndex(carouselIndex, QUOTES.length, 'next'));
    startTimer();
  });

  carousel.addEventListener('mouseenter', stopTimer);
  carousel.addEventListener('mouseleave', startTimer);

  startTimer();
}

/* ── Carousel helpers ───────────────────────────────────────── */

/**
 * Compute next carousel index with wrapping.
 * @param {number} current
 * @param {number} count
 * @param {'next'|'prev'} direction
 * @returns {number}
 */
function nextCarouselIndex(current, count, direction) {
  if (direction === 'next') return (current + 1) % count;
  return (current - 1 + count) % count;
}

/**
 * Simulate a sequence of carousel moves and return final index.
 * @param {number} start
 * @param {number} count
 * @param {('next'|'prev')[]} moves
 * @returns {number}
 */
function simulateCarousel(start, count, moves) {
  return moves.reduce((idx, move) => nextCarouselIndex(idx, count, move), start);
}

/* ── Water tracker simulation helper ───────────────────────── */

/**
 * Simulate a sequence of glass-index clicks and return final water count.
 * Clicking a filled glass unfills it; clicking an unfilled glass fills it.
 * @param {number[]} clicks  — array of glass indices 0–7
 * @returns {number}
 */
function simulateWaterClicks(clicks) {
  const glasses = new Array(8).fill(false);
  for (const idx of clicks) {
    if (idx >= 0 && idx < 8) glasses[idx] = !glasses[idx];
  }
  return glasses.filter(Boolean).length;
}

/* ── Daily Wellness Tracker ─────────────────────────────────── */

/**
 * Render the wellness score as an animated ring chart on #wellnessCanvas.
 * Falls back to numeric text in #wellnessScore if canvas is unsupported.
 * @param {number} score  0–100
 */
function renderWellnessScore(score) {
  const scoreEl = document.getElementById('wellnessScore');
  if (scoreEl) scoreEl.textContent = score;

  const canvas = document.getElementById('wellnessCanvas');
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cx = 100;
  const cy = 100;
  const radius = 75;
  const lineWidth = 16;
  const startAngle = -Math.PI / 2;           // top of circle
  const fullAngle  = 2 * Math.PI;

  const duration = 600; // ms
  const startTime = performance.now();

  // Resolve CSS custom property colours with fallbacks
  const style = getComputedStyle(document.documentElement);
  const primaryColor = style.getPropertyValue('--color-primary').trim() || '#4a7c59';
  const bgColor      = style.getPropertyValue('--color-border').trim()  || '#e0e0e0';

  function draw(now) {
    const elapsed  = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const currentAngle = startAngle + fullAngle * (score / 100) * progress;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, fullAngle);
    ctx.strokeStyle = bgColor;
    ctx.lineWidth   = lineWidth;
    ctx.lineCap     = 'butt';
    ctx.stroke();

    // Foreground ring (animated)
    if (score > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, currentAngle);
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth   = lineWidth;
      ctx.lineCap     = 'round';
      ctx.stroke();
    }

    if (progress < 1) {
      requestAnimationFrame(draw);
    }
  }

  requestAnimationFrame(draw);
}

/**
 * Persist current trackerState to localStorage.
 */
function saveTrackerState() {
  lsSet('trackerState', trackerState);
}

/**
 * Restore the tracker UI from trackerState and render the score.
 */
function loadTrackerUI() {
  // Water glasses
  const glassBtns = document.querySelectorAll('.glass-btn');
  glassBtns.forEach((btn, i) => {
    const filled = i < trackerState.water;
    btn.setAttribute('aria-pressed', String(filled));
    btn.classList.toggle('filled', filled);
  });

  // Mood buttons
  const moodBtns = document.querySelectorAll('.mood-btn');
  moodBtns.forEach(btn => {
    const isSelected = parseInt(btn.dataset.mood) === trackerState.mood;
    btn.classList.toggle('selected', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
  });

  // Exercise checkboxes
  const exerciseBoxes = document.querySelectorAll('input[name="exercise"]');
  exerciseBoxes.forEach((cb, i) => {
    cb.checked = Boolean(trackerState.exercise[i]);
  });

  // Sleep range
  const sleepRange = document.getElementById('sleepRange');
  const sleepValue = document.getElementById('sleepValue');
  if (sleepRange && sleepValue) {
    sleepRange.value = trackerState.sleep;
    sleepValue.textContent = trackerState.sleep;
    sleepRange.setAttribute('aria-valuenow', String(trackerState.sleep));
  }

  // Render initial score
  renderWellnessScore(computeWellnessScore(trackerState));
}

/**
 * Initialise the tracker section — wires all inputs and restores persisted state.
 */
function initTracker() {
  // Water glasses
  const glassBtns = document.querySelectorAll('.glass-btn');
  glassBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const pressed = btn.getAttribute('aria-pressed') === 'true';
      btn.setAttribute('aria-pressed', String(!pressed));
      btn.classList.toggle('filled', !pressed);
      trackerState.water = Array.from(glassBtns)
        .filter(b => b.getAttribute('aria-pressed') === 'true').length;
      saveTrackerState();
      renderWellnessScore(computeWellnessScore(trackerState));
    });
  });

  // Mood buttons
  const moodBtns = document.querySelectorAll('.mood-btn');
  moodBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      moodBtns.forEach(b => {
        b.classList.remove('selected');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('selected');
      btn.setAttribute('aria-pressed', 'true');
      trackerState.mood = parseInt(btn.dataset.mood);
      saveTrackerState();
      renderWellnessScore(computeWellnessScore(trackerState));
    });
  });

  // Exercise checkboxes
  const exerciseBoxes = document.querySelectorAll('input[name="exercise"]');
  exerciseBoxes.forEach((cb, i) => {
    cb.addEventListener('change', () => {
      trackerState.exercise[i] = cb.checked;
      saveTrackerState();
      renderWellnessScore(computeWellnessScore(trackerState));
    });
  });

  // Sleep range
  const sleepRange = document.getElementById('sleepRange');
  const sleepValue = document.getElementById('sleepValue');
  if (sleepRange && sleepValue) {
    sleepRange.addEventListener('input', () => {
      const val = parseFloat(sleepRange.value);
      sleepValue.textContent = val;
      trackerState.sleep = val;
      sleepRange.setAttribute('aria-valuenow', String(val));
      saveTrackerState();
      renderWellnessScore(computeWellnessScore(trackerState));
    });
  }

  // Restore persisted state
  loadTrackerUI();
}

/* ── Hormonal Health — Tabs ─────────────────────────────────── */

function initHormonalHealth() {
  const tabBtns  = Array.from(document.querySelectorAll('#hormonalTabs .tab-btn'));
  const panels   = Array.from(document.querySelectorAll('#hormonalPanels .tab-panel'));

  if (!tabBtns.length || !panels.length) return;

  function activateTab(btn) {
    // Update aria-selected on all buttons
    tabBtns.forEach(b => b.setAttribute('aria-selected', b === btn ? 'true' : 'false'));

    // Show/hide panels
    const targetId = btn.getAttribute('aria-controls');
    panels.forEach(panel => {
      if (panel.id === targetId) {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    });
  }

  // Click handler
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => activateTab(btn));
  });

  // Arrow key navigation
  tabBtns.forEach((btn, i) => {
    btn.addEventListener('keydown', (e) => {
      let targetIndex = null;
      if (e.key === 'ArrowRight') {
        targetIndex = (i + 1) % tabBtns.length;
      } else if (e.key === 'ArrowLeft') {
        targetIndex = (i - 1 + tabBtns.length) % tabBtns.length;
      }
      if (targetIndex !== null) {
        e.preventDefault();
        activateTab(tabBtns[targetIndex]);
        tabBtns[targetIndex].focus();
      }
    });
  });
}

/* ── Mental Wellness ────────────────────────────────────────── */

function initBreathing() {
  const circle   = document.getElementById('breathingCircle');
  const phaseEl  = document.getElementById('breathPhase');
  const btn      = document.getElementById('breathBtn');

  if (!circle || !phaseEl || !btn) return;

  // 4-7-8 phases: [label, duration ms, class]
  const PHASES = [
    { label: 'Inhale... (4s)', cls: 'inhale', duration: 4000 },
    { label: 'Hold... (7s)',   cls: 'hold',   duration: 7000 },
    { label: 'Exhale... (8s)', cls: 'exhale', duration: 8000 },
  ];

  let phaseIndex = 0;
  let timer      = null;
  let running    = false;

  function applyPhase(idx) {
    const phase = PHASES[idx];
    circle.classList.remove('inhale', 'hold', 'exhale');
    // Force reflow so re-adding the same class restarts the animation
    void circle.offsetWidth;
    circle.classList.add(phase.cls);
    phaseEl.textContent = phase.label;
  }

  function advance() {
    phaseIndex = (phaseIndex + 1) % PHASES.length;
    applyPhase(phaseIndex);
    // Schedule next phase
    clearTimeout(timer);
    timer = setTimeout(advance, PHASES[phaseIndex].duration);
  }

  function start() {
    running    = true;
    phaseIndex = 0;
    btn.textContent = 'Stop';
    btn.setAttribute('aria-label', 'Stop breathing exercise');
    applyPhase(phaseIndex);
    clearTimeout(timer);
    timer = setTimeout(advance, PHASES[phaseIndex].duration);
  }

  function stop() {
    running = false;
    clearTimeout(timer);
    timer = null;
    circle.classList.remove('inhale', 'hold', 'exhale');
    phaseEl.textContent = 'Press Start';
    btn.textContent = 'Start';
    btn.setAttribute('aria-label', 'Start breathing exercise');
  }

  btn.addEventListener('click', () => {
    if (running) stop(); else start();
  });
}

function initAccordion() {
  const triggers = document.querySelectorAll('.accordion-trigger');

  triggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
      const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      const contentId  = trigger.getAttribute('aria-controls');
      const content    = document.getElementById(contentId);

      // Close all other items
      triggers.forEach(other => {
        if (other !== trigger) {
          other.setAttribute('aria-expanded', 'false');
          const otherId      = other.getAttribute('aria-controls');
          const otherContent = document.getElementById(otherId);
          if (otherContent) otherContent.classList.remove('open');
        }
      });

      // Toggle clicked item
      trigger.setAttribute('aria-expanded', String(!isExpanded));
      if (content) content.classList.toggle('open', !isExpanded);
    });
  });
}

function initMentalWellness() {
  initBreathing();
  initAccordion();
}

/* ── Hero ───────────────────────────────────────────────────── */

function initHero() {
  const heroSection = document.getElementById('hero');
  const heroContent = heroSection ? heroSection.querySelector('.hero-content') : null;

  if (!heroSection || !heroContent) return;

  window.addEventListener('scroll', () => {
    const heroBottom = heroSection.offsetTop + heroSection.offsetHeight;
    if (window.scrollY < heroBottom) {
      heroContent.style.transform = `translateY(${window.scrollY * 0.3}px)`;
    }
  }, { passive: true });
}

/* ── Navbar ─────────────────────────────────────────────────── */

function initNavbar() {
  const hamburger      = document.getElementById('hamburger');
  const mobileNav      = document.getElementById('nav-links-mobile');
  const mobileNavLinks = mobileNav ? mobileNav.querySelectorAll('.nav-link') : [];

  // Hamburger toggle
  if (hamburger && mobileNav) {
    hamburger.addEventListener('click', () => {
      const isOpen = hamburger.getAttribute('aria-expanded') === 'true';
      hamburger.setAttribute('aria-expanded', String(!isOpen));
      mobileNav.setAttribute('aria-hidden', String(isOpen));
      mobileNav.classList.toggle('open', !isOpen);
    });

    // Close mobile nav when a link is clicked
    mobileNavLinks.forEach(link => {
      link.addEventListener('click', () => {
        hamburger.setAttribute('aria-expanded', 'false');
        mobileNav.setAttribute('aria-hidden', 'true');
        mobileNav.classList.remove('open');
      });
    });
  }

  // IntersectionObserver — active nav link tracking
  const sections  = document.querySelectorAll('main section[id]');
  const navLinks  = document.querySelectorAll('.nav-links .nav-link');

  if (sections.length && navLinks.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('id');
            navLinks.forEach(link => {
              const href = link.getAttribute('href');
              link.classList.toggle('active', href === `#${id}`);
            });
          }
        });
      },
      { rootMargin: `-${getComputedStyle(document.documentElement).getPropertyValue('--navbar-height').trim() || '68px'} 0px -60% 0px` }
    );

    sections.forEach(section => observer.observe(section));
  }
}

/* ── Daily Wellness Update ──────────────────────────────────── */

/**
 * Display the streak count in #streakDisplay.
 */
function initStreakDisplay() {
  const el = document.getElementById('streakDisplay');
  if (el) el.textContent = formatStreakMessage(streak);
}

/**
 * Populate #dailyUpdateGrid with 4 rotating content cards.
 */
function initDailyUpdate() {
  const grid = document.getElementById('dailyUpdateGrid');
  if (!grid) return;

  const today = new Date();
  const categories = [
    { key: 'nutrition',   label: 'Nutrition' },
    { key: 'fitness',     label: 'Fitness' },
    { key: 'mindfulness', label: 'Mindfulness' },
    { key: 'selfCare',    label: 'Self-Care' },
  ];

  grid.innerHTML = '';

  categories.forEach(({ key, label }) => {
    const { icon, items } = DAILY_CONTENT[key];
    const tip = selectDailyContent(today, items);

    const card = document.createElement('div');
    card.className = 'daily-card';
    card.setAttribute('role', 'listitem');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `${label}: ${tip}`);

    card.innerHTML = `
      <i class="fa-solid ${icon} daily-card-icon" aria-hidden="true"></i>
      <span class="daily-card-category">${label}</span>
      <p class="daily-card-tip">${tip}</p>
    `;

    function handleInteraction() {
      tipsExplored += 1;
      lsSet('tipsExplored', tipsExplored);
      card.classList.add('daily-card--explored');
    }

    card.addEventListener('click', handleInteraction);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleInteraction();
      }
    });

    grid.appendChild(card);
  });

  initStreakDisplay();
}

/* ── Blog / Resources ───────────────────────────────────────── */

const BLOG_CARDS = [
  {
    category: 'Nutrition',
    title: 'The Anti-Inflammatory Diet Guide for Women',
    excerpt: 'Discover how an anti-inflammatory diet can reduce chronic pain, balance hormones, and boost your energy levels naturally.',
    readTime: '5 min read',
  },
  {
    category: 'Mental Health',
    title: '5 Mindfulness Practices for Busy Women',
    excerpt: 'You don\'t need an hour of meditation to feel calmer. These five micro-practices fit into even the most hectic schedule.',
    readTime: '4 min read',
  },
  {
    category: 'Hormonal Health',
    title: 'Understanding Your Menstrual Cycle Phases',
    excerpt: 'Your cycle is more than just your period. Learn how each phase affects your energy, mood, and nutritional needs.',
    readTime: '7 min read',
  },
  {
    category: 'Fitness',
    title: 'Strength Training for Women: Where to Start',
    excerpt: 'Lifting weights won\'t make you bulky — it will make you stronger, leaner, and more confident. Here\'s your beginner\'s guide.',
    readTime: '6 min read',
  },
  {
    category: 'Sleep',
    title: 'Why Women Need More Sleep Than Men',
    excerpt: 'Research shows women are more susceptible to sleep deprivation. Here\'s what the science says and how to optimize your rest.',
    readTime: '5 min read',
  },
  {
    category: 'Self-Care',
    title: 'Building a Morning Routine That Actually Sticks',
    excerpt: 'Forget the 5am wake-up hype. A sustainable morning routine is one that works for your life, your body, and your goals.',
    readTime: '4 min read',
  },
];

// Gradient variants for blog card image placeholders
const BLOG_GRADIENTS = [
  'linear-gradient(135deg, #2d6a4f 0%, #52b788 60%, #74c69d 100%)',
  'linear-gradient(135deg, #40916c 0%, #74c69d 60%, #f4a7b9 100%)',
  'linear-gradient(135deg, #1b4332 0%, #2d6a4f 60%, #52b788 100%)',
  'linear-gradient(135deg, #52b788 0%, #e9c46a 60%, #f4a7b9 100%)',
  'linear-gradient(135deg, #2d6a4f 0%, #40916c 50%, #b7e4c7 100%)',
  'linear-gradient(135deg, #74c69d 0%, #52b788 50%, #2d6a4f 100%)',
];

/**
 * Populate #blogGrid with 6 blog card elements.
 */
function initBlog() {
  const grid = document.getElementById('blogGrid');
  if (!grid) return;

  BLOG_CARDS.forEach((card, i) => {
    const article = document.createElement('article');
    article.className = 'blog-card';
    article.setAttribute('role', 'listitem');

    article.innerHTML = `
      <div class="blog-card-image" style="background: ${BLOG_GRADIENTS[i]}" aria-hidden="true"></div>
      <div class="blog-card-body">
        <span class="blog-card-badge">${card.category}</span>
        <h3 class="blog-card-title">${card.title}</h3>
        <p class="blog-card-excerpt">${card.excerpt}</p>
        <div class="blog-card-footer">
          <span class="blog-card-read-time">
            <i class="fa-regular fa-clock" aria-hidden="true"></i> ${card.readTime}
          </span>
          <a href="#" class="blog-card-link" aria-label="Read more: ${card.title}">Read More</a>
        </div>
      </div>
    `;

    grid.appendChild(article);
  });
}

/* ── Chatbot ────────────────────────────────────────────────── */

function initChatbot() {
  const fab         = document.getElementById('chatbotFab');
  const panel       = document.getElementById('chatPanel');
  const closeBtn    = document.getElementById('chatClose');
  const messages    = document.getElementById('chatMessages');
  const chatInput   = document.getElementById('chatInput');
  const sendBtn     = document.getElementById('chatSend');

  if (!fab || !panel || !closeBtn || !messages || !chatInput || !sendBtn) {
    console.warn('initChatbot: required DOM nodes missing');
    return;
  }

  // Runtime state
  let isOpen       = false;
  let greetingSent = false;
  let typingNode   = null;

  const GREETING = "Hi! I'm your BloomWell assistant 🌿 Ask me about nutrition, sleep, stress, exercise, or any wellness topic!";
  const CHIP_TOPICS = ['sleep', 'nutrition', 'stress', 'exercise', 'hormones', 'breathing'];

  /* ── helpers ── */

  function _scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function _appendBubble(role, text) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble chat-bubble--${role}`;
    bubble.textContent = text;
    messages.appendChild(bubble);
    _scrollToBottom();
    chatHistory.push({ role, text, timestamp: new Date() });
    return bubble;
  }

  function _showTyping() {
    const el = document.createElement('div');
    el.className = 'chat-typing';
    el.setAttribute('aria-label', 'BloomWell is typing');
    el.innerHTML = '<span></span><span></span><span></span>';
    messages.appendChild(el);
    typingNode = el;
    _scrollToBottom();
  }

  function _hideTyping() {
    if (typingNode && typingNode.parentNode) {
      typingNode.parentNode.removeChild(typingNode);
    }
    typingNode = null;
  }

  function _botReply(userInput) {
    _showTyping();
    const delay = 800 + Math.random() * 400; // 800–1200 ms
    setTimeout(() => {
      _hideTyping();
      let response = matchChatbotResponse(userInput, CHATBOT_RESPONSES);
      if (!response) response = CHATBOT_RESPONSES.default;
      _appendBubble('bot', response);
    }, delay);
  }

  function _submitMessage(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    _appendBubble('user', trimmed);
    chatInput.value = '';
    sendBtn.disabled = true;
    _botReply(trimmed);
  }

  function _renderChips() {
    const chips = document.createElement('div');
    chips.className = 'chat-chips';
    CHIP_TOPICS.forEach(topic => {
      const btn = document.createElement('button');
      btn.className = 'chat-chip';
      btn.type = 'button';
      btn.textContent = topic;
      btn.addEventListener('click', () => _submitMessage(topic));
      chips.appendChild(btn);
    });
    messages.appendChild(chips);
    _scrollToBottom();
  }

  function _openPanel() {
    panel.removeAttribute('hidden');
    fab.setAttribute('aria-expanded', 'true');
    isOpen = true;

    // Re-render history on subsequent opens
    if (greetingSent) {
      messages.innerHTML = '';
      chatHistory.forEach(entry => {
        const bubble = document.createElement('div');
        bubble.className = `chat-bubble chat-bubble--${entry.role}`;
        bubble.textContent = entry.text;
        messages.appendChild(bubble);
      });
      _scrollToBottom();
    }

    // First open: greeting + chips
    if (!greetingSent) {
      _appendBubble('bot', GREETING);
      _renderChips();
      greetingSent = true;
    }

    chatInput.focus();
  }

  function _closePanel() {
    panel.setAttribute('hidden', '');
    fab.setAttribute('aria-expanded', 'false');
    isOpen = false;
    fab.focus();
  }

  /* ── event wiring ── */

  fab.addEventListener('click', () => {
    if (isOpen) {
      _closePanel();
    } else {
      _openPanel();
    }
  });

  closeBtn.addEventListener('click', _closePanel);

  chatInput.addEventListener('input', () => {
    sendBtn.disabled = chatInput.value.trim() === '';
  });

  sendBtn.addEventListener('click', () => {
    _submitMessage(chatInput.value);
  });

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      _submitMessage(chatInput.value);
    }
    // Shift+Enter: allow default newline behaviour
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      _closePanel();
    }
  });
}

/* ── DOMContentLoaded entry point ───────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Apply persisted dark mode
  setDarkMode(darkMode);
  initDarkMode();

  // Footer year
  const yearEl = document.getElementById('footerYear');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Initialize AOS
  if (typeof AOS !== 'undefined') {
    AOS.init({ duration: 700, once: true, offset: 80 });
  }

  // Streak logic
  const lastVisit = lsGet('lastVisit', null);
  if (lastVisit) {
    const diff = Math.round(
      (new Date(TODAY) - new Date(lastVisit)) / (1000 * 60 * 60 * 24)
    );
    streak = computeStreak(streak, diff === 1);
  } else {
    streak = 1;
  }
  lsSet('streak', streak);
  lsSet('lastVisit', TODAY);

  // Stub: individual feature init functions will be added in subsequent tasks
  initNavbar();
  initHero();
  // initPhysicalHealth();
  initMentalWellness();
  initHormonalHealth();
  initTracker();
  initDailyUpdate();
  initCarousel();
  initBlog();
  initChatbot();
  // initFooter();
});

/* ── Exports (for test environment) ────────────────────────── */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parseTrackerState,
    computeWellnessScore,
    selectDailyContent,
    computeStreak,
    formatStreakMessage,
    setDarkMode,
    toggleDarkMode,
    getDarkMode,
    matchChatbotResponse,
    nextCarouselIndex,
    simulateCarousel,
    simulateWaterClicks,
    CHATBOT_RESPONSES,
    KNOWN_KEYWORDS,
    DEFAULT_TRACKER,
    DAILY_CONTENT,
  };
}
