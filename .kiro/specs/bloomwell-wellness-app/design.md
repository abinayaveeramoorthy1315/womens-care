# BloomWell — Design Document

## Overview

BloomWell is a single-page women's health and wellness web application built with pure HTML, CSS, and JavaScript (no frameworks, no build tools, no backend). It delivers an interactive, visually polished experience covering physical health, mental wellness, hormonal health, daily tracking, content discovery, and an AI-style chatbot — all persisted via localStorage.

The application ships as three files: `index.html`, `style.css`, and `app.js`. All dependencies (AOS.js, Font Awesome 6, Google Fonts) are loaded from CDN.

### Goals

- Provide women with accessible, engaging health and wellness content and tools
- Deliver a premium visual experience (rich green palette, Playfair Display headings, smooth animations)
- Work entirely client-side with no server dependency
- Be fully responsive from 320 px mobile to wide desktop
- Support dark/light mode with localStorage persistence

---

## Architecture

BloomWell follows a **single-page, section-based architecture**. There is no routing — all content lives in one HTML document and navigation uses smooth scroll anchors.

```
index.html          — semantic HTML structure, all sections
style.css           — CSS custom properties, layout, animations, dark mode
app.js              — all interactivity: tracker, chatbot, carousel, tabs, etc.
```

### Dependency Graph

```
index.html
  ├── style.css
  ├── app.js
  ├── Google Fonts CDN  (Playfair Display, Inter)
  ├── Font Awesome 6 CDN
  └── AOS.js CDN
```

### State Management

All mutable state lives in JavaScript module-level variables and is synced to `localStorage` where persistence is required:

| State | Storage | Scope |
|---|---|---|
| Dark mode preference | `localStorage.darkMode` | Global |
| Daily tracker values (water, mood, exercise, sleep) | `localStorage.trackerState` | Daily (keyed by date) |
| Daily wellness streak | `localStorage.streak` | Persistent |
| Tips explored count | `localStorage.tipsExplored` | Persistent |
| Carousel position | In-memory | Session |
| Chatbot history | In-memory | Session |

---

## Components and Interfaces

### 1. Navbar

- Fixed position, `backdrop-filter: blur(12px)`
- Logo: pink SVG flower + "BloomWell" in Playfair Display
- Smooth-scroll anchor links to all sections
- Hamburger menu (toggle class) on mobile (`< 768px`)
- Dark mode toggle button (sun/moon icon swap)
- Active link underline via `IntersectionObserver` on sections

### 2. Hero Section

- Full-viewport (`100vh`) with animated background circles (CSS keyframe `float`)
- Gradient headline: "Bloom Into Your Best Self"
- Subtext paragraph + two CTA buttons (primary filled, secondary outlined)
- Three floating cards (Heart Health, Mental Clarity, Natural Balance) with CSS `animation: float`
- Stats row: 50K+ Women, 200+ Tips, 98% Feel Better
- Parallax scroll effect via `scroll` event listener adjusting `transform: translateY`

### 3. Physical Health — Flip Cards

- 4-column CSS Grid (responsive: 2-col tablet, 1-col mobile)
- Each card: CSS 3D flip on `:hover` using `transform-style: preserve-3d`
- Front face: Font Awesome icon + title + tagline
- Back face: `<ul>` of 4–5 wellness tips
- Cards: Fitness, Nutrition, Sleep, Hydration

### 4. Mental Wellness

- Two-column layout (responsive: stacked on mobile)
- Left: Breathing Exercise
  - Animated circle that expands/contracts via CSS class toggling
  - 4-7-8 technique: 4s inhale, 7s hold, 8s exhale
  - Phase label updates via `setInterval`
  - Start/Stop button
- Right: Accordion FAQ
  - 4 items, one open at a time
  - Toggle via `aria-expanded` + max-height CSS transition

### 5. Hormonal & Women-Specific Health — Tabs

- 4 tabs: Menstrual Health, PCOS Awareness, Pregnancy, Menopause
- Tab switching via `data-tab` attributes and `aria-selected`
- Each panel: icon, heading, descriptive content, bullet list of tips
- Keyboard accessible (arrow key navigation)

### 6. Daily Wellness Tracker

- 4 tracker cards in a 2×2 grid:
  - **Water**: 8 glass SVG/icon buttons, click to fill/unfill
  - **Mood**: 6 emoji buttons (😢😕😐🙂😊😄), single-select
  - **Exercise**: 5 labeled checkboxes
  - **Sleep**: `<input type="range">` 4–12 hours
- Live Wellness Score: HTML5 `<canvas>` ring chart
  - Score 0–100 computed from tracker inputs
  - Animated arc draw via `requestAnimationFrame`
- All state persisted to `localStorage` keyed by today's date (ISO string)

### 7. Daily Wellness Update — Rotating Content Cards

- 4 category cards (Nutrition, Fitness, Mindfulness, Self-Care)
- Content selected by `new Date().getDate() % items.length` for daily rotation
- 14+ items per category (56 total strings in `app.js`)
- Streak counter: increments if user visits on consecutive days (localStorage)
- Tips-explored count: increments on card interaction

### 8. Quotes Carousel

- 5 quotes, auto-advance every 5 seconds (`setInterval`)
- Prev/Next buttons
- Dot indicators (click to jump)
- CSS `opacity` + `transform` transition between slides
- Pauses on hover

### 9. Blog / Resources

- 6-card CSS Grid (3-col desktop, 2-col tablet, 1-col mobile)
- Each card: category badge, image placeholder, title, excerpt, "Read More" link
- Hover lift: `transform: translateY(-6px)` + shadow deepening

### 10. Footer

- 4-column grid: Brand + tagline, Quick Links, Resources, Newsletter
- Social icons (Font Awesome): Instagram, Twitter/X, Facebook, Pinterest
- Newsletter: `<input type="email">` + submit button (client-side validation only)
- Copyright line

### 11. Chatbot

- Floating action button (bottom-right, fixed)
- Slide-up chat panel (`transform: translateY` toggle)
- Message list with user/bot bubble styling
- Typing indicator (3-dot CSS animation)
- 20+ keyword-matched responses in a `responses` map in `app.js`
- Quick reply chips rendered after bot response
- Input: `<textarea>` + send button, Enter key support

---

## Data Models

### TrackerState

```js
{
  date: "2025-01-15",       // ISO date string
  water: 3,                 // 0–8 glasses
  mood: 4,                  // 0–5 index (null if unset)
  exercise: [true, false, true, false, false],  // 5 booleans
  sleep: 7.5                // 4–12 hours
}
```

### WellnessScore (computed, not stored)

```js
{
  water: 0–25,    // (water/8) * 25
  mood: 0–25,     // (mood/5) * 25
  exercise: 0–25, // (checked/5) * 25
  sleep: 0–25,    // normalized 4–12 range * 25
  total: 0–100
}
```

### DailyContent

```js
{
  category: "Nutrition" | "Fitness" | "Mindfulness" | "Self-Care",
  items: string[],   // 14+ items
  icon: string       // Font Awesome class
}
```

### ChatMessage

```js
{
  role: "user" | "bot",
  text: string,
  timestamp: Date
}
```

### Quote

```js
{
  text: string,
  author: string
}
```

### BlogCard

```js
{
  category: string,
  title: string,
  excerpt: string,
  readTime: string
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Wellness Score Bounds

*For any* combination of tracker inputs (water 0–8, mood 0–5, exercise 0–5 checked, sleep 4–12), the computed wellness score SHALL always be in the range [0, 100].

**Validates: Requirements — Daily Wellness Tracker (score computation)**

### Property 2: Tracker State Round Trip

*For any* tracker state object, serializing it to localStorage and deserializing it back SHALL produce an object equal to the original.

**Validates: Requirements — localStorage persistence of tracker state**

### Property 3: Dark Mode Toggle Idempotence

*For any* initial dark mode state, toggling dark mode twice SHALL return the application to its original state (same class on `<body>`, same localStorage value).

**Validates: Requirements — dark/light mode toggle persisted in localStorage**

### Property 4: Daily Content Determinism

*For any* given calendar date, the daily content card selection function SHALL always return the same item for that date (deterministic rotation).

**Validates: Requirements — Daily Wellness Update rotating content using Date() logic**

### Property 5: Chatbot Response Coverage

*For any* input string containing a recognized keyword, the chatbot SHALL return a non-empty response string.

**Validates: Requirements — 20+ keyword-matched chatbot responses**

### Property 6: Water Tracker Bounds

*For any* sequence of glass-click interactions, the water count SHALL never fall below 0 or exceed 8.

**Validates: Requirements — Water intake tracker (8 animated glass icons)**

### Property 7: Streak Monotonicity

*For any* sequence of daily visits on consecutive days, the streak counter SHALL be non-decreasing and SHALL increment by exactly 1 per consecutive day.

**Validates: Requirements — streak count via localStorage**

### Property 8: Carousel Index Wrap

*For any* carousel position and any number of next/prev navigations, the active slide index SHALL always be in the range [0, slideCount - 1] (wraps correctly).

**Validates: Requirements — Quotes Carousel prev/next navigation**

---

## Error Handling

### localStorage Unavailability

- All localStorage reads are wrapped in `try/catch`
- If unavailable (private browsing, quota exceeded), the app falls back to in-memory state gracefully
- No error is surfaced to the user; functionality degrades silently

### Invalid Tracker State

- On load, deserialized tracker state is validated against expected shape
- If date key doesn't match today, state resets to defaults (new day)
- Missing fields default to 0/null/false

### Canvas Unavailability

- Wellness Score canvas checks `getContext('2d')` support
- Falls back to a numeric text display if canvas is unsupported

### Chatbot Input

- Empty or whitespace-only messages are rejected (send button disabled)
- Unrecognized keywords return a friendly default fallback response

### Newsletter Form

- Client-side email format validation via `type="email"` + pattern check
- Invalid submission shows inline error message, does not clear field

---

## Testing Strategy

### Unit Tests

Unit tests cover specific examples, edge cases, and pure functions:

- `computeWellnessScore(state)` — test boundary inputs (all zeros, all max, mixed)
- `selectDailyContent(date, items)` — test same date returns same index, different dates may differ
- `matchChatbotResponse(input, responses)` — test known keywords, unknown input, empty string
- `parseTrackerState(json)` — test valid JSON, malformed JSON, missing fields, wrong date
- `formatStreakMessage(streak)` — test 0, 1, 7, 30 day streaks
- Carousel index wrap: test next from last, prev from first

### Property-Based Tests

Each property-based test runs a minimum of 100 iterations with randomly generated inputs.

Recommended library: **fast-check** (JavaScript) for property-based testing.

Each test is tagged with the design property it validates:

**Property 1 — Wellness Score Bounds**
```
// Feature: bloomwell-wellness-app, Property 1: Wellness score always in [0,100]
fc.assert(fc.property(
  fc.record({ water: fc.integer(0,8), mood: fc.integer(0,5),
               exercise: fc.integer(0,5), sleep: fc.float(4,12) }),
  (inputs) => {
    const score = computeWellnessScore(inputs);
    return score >= 0 && score <= 100;
  }
), { numRuns: 100 });
```

**Property 2 — Tracker State Round Trip**
```
// Feature: bloomwell-wellness-app, Property 2: localStorage round trip
fc.assert(fc.property(
  arbitraryTrackerState(),
  (state) => deepEqual(parseTrackerState(JSON.stringify(state)), state)
), { numRuns: 100 });
```

**Property 3 — Dark Mode Toggle Idempotence**
```
// Feature: bloomwell-wellness-app, Property 3: double toggle restores state
fc.assert(fc.property(
  fc.boolean(),
  (initial) => {
    setDarkMode(initial); toggleDarkMode(); toggleDarkMode();
    return getDarkMode() === initial;
  }
), { numRuns: 100 });
```

**Property 4 — Daily Content Determinism**
```
// Feature: bloomwell-wellness-app, Property 4: same date → same content
fc.assert(fc.property(
  fc.date(),
  (date) => selectDailyContent(date, items) === selectDailyContent(date, items)
), { numRuns: 100 });
```

**Property 5 — Chatbot Response Coverage**
```
// Feature: bloomwell-wellness-app, Property 5: known keyword → non-empty response
fc.assert(fc.property(
  fc.constantFrom(...KNOWN_KEYWORDS),
  (keyword) => matchChatbotResponse(keyword).length > 0
), { numRuns: 100 });
```

**Property 6 — Water Tracker Bounds**
```
// Feature: bloomwell-wellness-app, Property 6: water count stays in [0,8]
fc.assert(fc.property(
  fc.array(fc.integer(0,7)),  // sequence of glass indices clicked
  (clicks) => {
    const count = simulateWaterClicks(clicks);
    return count >= 0 && count <= 8;
  }
), { numRuns: 100 });
```

**Property 7 — Streak Monotonicity**
```
// Feature: bloomwell-wellness-app, Property 7: consecutive visits increment streak by 1
fc.assert(fc.property(
  fc.integer(0, 365),
  (startStreak) => {
    const result = computeStreak(startStreak, true /* consecutive */);
    return result === startStreak + 1;
  }
), { numRuns: 100 });
```

**Property 8 — Carousel Index Wrap**
```
// Feature: bloomwell-wellness-app, Property 8: carousel index always in [0, count-1]
fc.assert(fc.property(
  fc.integer(0,4), fc.array(fc.oneof(fc.constant('next'), fc.constant('prev'))),
  (start, moves) => {
    const idx = simulateCarousel(start, 5, moves);
    return idx >= 0 && idx < 5;
  }
), { numRuns: 100 });
```

### Accessibility Testing

- Manual keyboard navigation check for tabs, accordion, carousel, chatbot
- Screen reader smoke test with VoiceOver/NVDA for aria-labels and sr-only text
- Color contrast check (WCAG AA) for primary green on white and dark mode backgrounds
