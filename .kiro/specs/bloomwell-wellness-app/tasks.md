# Implementation Plan: BloomWell — Women's Health & Wellness Web App

## Overview

Implement BloomWell as three files (`index.html`, `style.css`, `app.js`) using pure HTML, CSS, and JavaScript with CDN dependencies. Tasks are ordered so each step builds on the previous, ending with full integration.

## Tasks

- [x] 1. Scaffold project files and global styles
  - Create `index.html` with semantic document structure, CDN `<link>`/`<script>` tags for AOS.js, Font Awesome 6, and Google Fonts (Playfair Display, Inter)
  - Create `style.css` with CSS custom properties for the green palette, dark-mode variables, typography scale, and reset/base rules
  - Create `app.js` with module-level state variables and the `DOMContentLoaded` entry point
  - _Requirements: Three-file architecture, CDN dependencies, CSS custom properties_

- [x] 2. Implement Navbar and dark/light mode
  - [x] 2.1 Build the fixed navbar in `index.html` — logo, smooth-scroll anchor links, hamburger button, dark-mode toggle button
    - Add CSS: `backdrop-filter: blur(12px)`, active-link underline, mobile hamburger styles
    - Wire hamburger toggle and `IntersectionObserver` active-link logic in `app.js`
    - _Requirements: Navbar, smooth scroll, mobile hamburger_
  - [x] 2.2 Implement dark/light mode toggle
    - `setDarkMode(bool)`, `toggleDarkMode()`, `getDarkMode()` pure functions in `app.js`
    - Persist preference to `localStorage.darkMode`; apply on page load
    - _Requirements: Dark/light mode, localStorage persistence_
  - [ ]* 2.3 Write property test for dark mode toggle idempotence
    - **Property 3: Double toggle restores original state**
    - **Validates: Requirements — dark/light mode toggle persisted in localStorage**

- [x] 3. Implement Hero section
  - Add Hero HTML: gradient headline, subtext, two CTA buttons, three floating cards, stats row
  - Add CSS: `100vh` layout, animated background circles (`@keyframes float`), floating card animations
  - Wire parallax scroll effect in `app.js` via `scroll` event listener adjusting `transform: translateY`
  - _Requirements: Hero section, animated background, parallax, stats row_

- [x] 4. Implement Physical Health flip cards
  - Add 4 flip-card HTML structures (Fitness, Nutrition, Sleep, Hydration) inside a CSS Grid section
  - Add CSS: `transform-style: preserve-3d`, front/back faces, 4-col → 2-col → 1-col responsive grid
  - _Requirements: Physical Health section, CSS 3D flip cards, responsive grid_

- [x] 5. Implement Mental Wellness section
  - [x] 5.1 Build breathing exercise component
    - HTML: animated circle element, phase label, Start/Stop button
    - CSS: expand/contract keyframe animation toggled by class
    - JS: 4-7-8 `setInterval` cycle updating phase label and circle class
    - _Requirements: Breathing exercise, 4-7-8 technique_
  - [x] 5.2 Build accordion FAQ
    - HTML: 4 accordion items with `aria-expanded` attributes
    - CSS: `max-height` transition for open/close
    - JS: toggle logic ensuring only one item open at a time
    - _Requirements: Accordion FAQ, one-open-at-a-time_

- [x] 6. Implement Hormonal Health tabs
  - Add 4 tab buttons (`data-tab`, `aria-selected`) and 4 panel divs in `index.html`
  - CSS: active tab indicator styles
  - JS: tab-switch handler + arrow-key keyboard navigation
  - _Requirements: Hormonal Health tabs, keyboard accessibility_

- [x] 7. Implement Daily Wellness Tracker and score
  - [x] 7.1 Build tracker UI
    - HTML: 2×2 grid — 8 glass icons (water), 6 emoji buttons (mood), 5 checkboxes (exercise), range input (sleep)
    - CSS: filled/unfilled glass states, selected emoji highlight, range slider styling
    - _Requirements: Daily Wellness Tracker UI_
  - [x] 7.2 Implement `computeWellnessScore(state)` and Canvas ring chart
    - Pure function: `water/8*25 + mood/5*25 + exercise/5*25 + normalizedSleep*25`
    - Canvas arc draw via `requestAnimationFrame`; fallback to numeric text if canvas unsupported
    - _Requirements: Wellness score 0–100, Canvas ring chart_
  - [ ]* 7.3 Write property test for wellness score bounds
    - **Property 1: Score always in [0, 100] for any valid inputs**
    - **Validates: Requirements — Daily Wellness Tracker score computation**
  - [x] 7.4 Implement tracker state persistence
    - `parseTrackerState(json)` validates shape and date key; resets to defaults on new day
    - Save/load `localStorage.trackerState` keyed by today's ISO date string
    - Wire all tracker inputs to update state and re-render score on change
    - _Requirements: localStorage tracker persistence, daily reset_
  - [ ]* 7.5 Write property test for tracker state round trip
    - **Property 2: serialize → deserialize produces equal object**
    - **Validates: Requirements — localStorage persistence of tracker state**

- [x] 8. Checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement Daily Wellness Update section
  - [x] 9.1 Build rotating content cards
    - JS: `selectDailyContent(date, items)` using `date.getDate() % items.length`
    - HTML: 4 category cards (Nutrition, Fitness, Mindfulness, Self-Care) populated from 56-item data arrays in `app.js`
    - Wire card interaction to increment `localStorage.tipsExplored`
    - _Requirements: Daily Wellness Update, 14+ items per category, daily rotation_
  - [ ]* 9.2 Write property test for daily content determinism
    - **Property 4: Same date always returns same content item**
    - **Validates: Requirements — rotating content using Date() logic**
  - [x] 9.3 Implement streak counter
    - `computeStreak(currentStreak, isConsecutive)` pure function
    - On page load: compare last-visit date in localStorage; increment if consecutive, reset if gap
    - Display streak count in section UI
    - _Requirements: Streak counter, localStorage persistence_
  - [ ]* 9.4 Write property test for streak monotonicity
    - **Property 7: Consecutive visit increments streak by exactly 1**
    - **Validates: Requirements — streak count via localStorage**

- [x] 10. Implement Quotes Carousel
  - [x] 10.1 Build carousel HTML/CSS and auto-advance logic
    - HTML: 5 quote slides, prev/next buttons, dot indicators
    - CSS: `opacity` + `transform` transition between slides
    - JS: `setInterval` 5-second auto-advance; pause on `mouseenter`, resume on `mouseleave`
    - _Requirements: Quotes Carousel, auto-advance, dot indicators_
  - [ ]* 10.2 Write property test for carousel index wrap
    - **Property 8: Active index always in [0, slideCount - 1] after any nav sequence**
    - **Validates: Requirements — Quotes Carousel prev/next navigation**

- [x] 11. Implement Blog / Resources section
  - HTML: 6-card CSS Grid with category badge, image placeholder, title, excerpt, "Read More" link
  - CSS: 3-col → 2-col → 1-col responsive grid; hover lift `transform: translateY(-6px)` + shadow
  - _Requirements: Blog/Resources section, responsive grid, hover effect_

- [x] 12. Implement Chatbot
  - [x] 12.1 Build chatbot UI
    - HTML: fixed FAB (bottom-right), slide-up chat panel, message list, textarea + send button
    - CSS: user/bot bubble styles, 3-dot typing indicator animation, slide-up toggle transition
    - _Requirements: Chatbot UI, floating action button_
  - [x] 12.2 Implement `matchChatbotResponse(input, responses)` and keyword map
    - 20+ keyword-to-response entries in `responses` map in `app.js`
    - Fallback default response for unrecognized input
    - Reject empty/whitespace input (disable send button)
    - Render quick-reply chips after each bot response
    - Wire Enter key to send
    - _Requirements: 20+ keyword responses, quick reply chips, input validation_
  - [ ]* 12.3 Write property test for chatbot response coverage
    - **Property 5: Any recognized keyword returns a non-empty response**
    - **Validates: Requirements — 20+ keyword-matched chatbot responses**

- [-] 13. Implement Footer
  - HTML: 4-column grid — brand/tagline, Quick Links, Resources, Newsletter form
  - Social icons via Font Awesome; newsletter `<input type="email">` with client-side validation and inline error message
  - CSS: responsive collapse to 2-col → 1-col; copyright line
  - _Requirements: Footer, newsletter validation, social icons_

- [~] 14. Initialize AOS.js and wire global accessibility
  - Call `AOS.init()` in `app.js` after DOM ready; add `data-aos` attributes to section elements in `index.html`
  - Add `aria-label`, `role`, `tabindex`, and `sr-only` text throughout for keyboard and screen-reader accessibility
  - Wrap all localStorage calls in `try/catch` for graceful degradation
  - _Requirements: AOS scroll animations, full accessibility, localStorage error handling_

- [~] 15. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use **fast-check** (loaded via CDN or npm for test environment)
- Checkpoints ensure incremental validation before moving to the next phase
