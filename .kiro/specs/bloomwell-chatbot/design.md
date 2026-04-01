# Design Document: BloomWell Chatbot

## Overview

The BloomWell Chatbot wires the existing UI scaffold (`#chatbotFab`, `#chatPanel`, `#chatMessages`, `#chatInput`, `#chatSend`, `#chatClose`) and the existing pure function `matchChatbotResponse` into a fully interactive wellness assistant. The implementation lives entirely in `app.js` (inside `initChatbot()`) and `style.css` (chatbot-specific rules). No new HTML is required beyond what already exists.

The chatbot is keyword-driven: user input is matched against `CHATBOT_RESPONSES` via `matchChatbotResponse`. A simulated typing delay (800–1200 ms) gives the interaction a natural feel. Quick-reply chips surface common topics so users can engage without typing. The in-memory `chatHistory` array persists the conversation for the duration of the browser session.

---

## Architecture

The feature follows the existing module pattern in `app.js`: a single `initChatbot()` function wires all DOM event listeners and owns the chatbot's runtime state. It is called once from `DOMContentLoaded`.

```
DOMContentLoaded
  └── initChatbot()
        ├── _openPanel()        — show panel, render history, focus input
        ├── _closePanel()       — hide panel, return focus to FAB
        ├── _submitMessage(text)— push to chatHistory, render bubble, trigger bot reply
        ├── _showTyping()       — append typing indicator DOM node
        ├── _hideTyping()       — remove typing indicator DOM node
        ├── _botReply(text)     — call matchChatbotResponse, push to chatHistory, render bubble
        └── _renderChips()      — render quick-reply chip bar
```

All helper functions are closures inside `initChatbot()` — they share access to the DOM references and `chatHistory` without polluting the module scope.

```mermaid
sequenceDiagram
    participant User
    participant FAB
    participant Panel
    participant JS (initChatbot)
    participant matchChatbotResponse

    User->>FAB: click
    FAB->>Panel: remove hidden, aria-expanded=true
    JS (initChatbot)->>Panel: render chatHistory, focus #chatInput
    JS (initChatbot)->>Panel: render quick-reply chips (first open only)

    User->>Panel: type message + Enter / click Send
    JS (initChatbot)->>Panel: append user bubble, push to chatHistory
    JS (initChatbot)->>Panel: show typing indicator (<100ms)
    JS (initChatbot)->>matchChatbotResponse: call with input
    matchChatbotResponse-->>JS (initChatbot): response string
    JS (initChatbot)->>Panel: remove typing indicator, append bot bubble (800–1200ms delay)
    JS (initChatbot)->>Panel: scroll to bottom
```

---

## Components and Interfaces

### `initChatbot()` — main entry point

Called once from `DOMContentLoaded`. Queries all chatbot DOM nodes, attaches event listeners, and exposes no public API.

**DOM nodes used (all pre-existing in index.html):**

| ID / selector       | Role                                      |
|---------------------|-------------------------------------------|
| `#chatbotFab`       | FAB toggle button                         |
| `#chatPanel`        | Dialog container (`role="dialog"`)        |
| `#chatClose`        | Close button inside panel                 |
| `#chatMessages`     | Scrollable message list (`aria-live`)     |
| `#chatInput`        | Textarea for user input                   |
| `#chatSend`         | Send button (disabled when input empty)   |

**New DOM nodes created at runtime:**

| Element                    | Class(es)                          | Purpose                          |
|----------------------------|------------------------------------|----------------------------------|
| `<div>`                    | `chat-bubble chat-bubble--user`    | User message bubble              |
| `<div>`                    | `chat-bubble chat-bubble--bot`     | Bot message bubble               |
| `<div>`                    | `chat-typing`                      | Animated typing indicator        |
| `<div>`                    | `chat-chips`                       | Quick-reply chip container       |
| `<button>`                 | `chat-chip`                        | Individual quick-reply chip      |

### `matchChatbotResponse(input, responses)` — existing pure function

No changes. Accepts a string and the responses map; returns the matched response string or `responses.default`.

### `chatHistory` — existing module-level array

Shape of each entry:
```js
{ role: 'user' | 'bot', text: string, timestamp: Date }
```

---

## Data Models

### ChatMessage

```js
/**
 * @typedef {Object} ChatMessage
 * @property {'user'|'bot'} role
 * @property {string}       text       — non-empty string
 * @property {Date}         timestamp
 */
```

### ChatbotState (runtime, inside initChatbot closure)

```js
{
  isOpen:        boolean,   // whether the panel is currently visible
  greetingSent:  boolean,   // true after the first-open greeting is appended
  typingNode:    Element|null  // reference to the current typing indicator node
}
```

### Quick-reply chip topics

A fixed array of 6 labels drawn from `KNOWN_KEYWORDS`:

```js
const CHIP_TOPICS = ['sleep', 'nutrition', 'stress', 'exercise', 'hormones', 'breathing'];
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: FAB toggle round-trip

*For any* initial state where the chat panel is closed, clicking the FAB should open the panel (remove `hidden`); clicking the FAB again should close it (set `hidden`). The panel visibility should always be the inverse of its state before the click.

**Validates: Requirements 1.1, 1.2**

---

### Property 2: aria-expanded mirrors panel visibility

*For any* panel state (open or closed), the FAB's `aria-expanded` attribute should equal `"true"` when the panel is visible and `"false"` when it is hidden.

**Validates: Requirements 1.4, 1.5**

---

### Property 3: Send button enabled iff input has non-whitespace content

*For any* string value set on `#chatInput`, the send button should be enabled (no `disabled` attribute) if and only if the string contains at least one non-whitespace character; otherwise it should be disabled.

**Validates: Requirements 2.1, 2.2**

---

### Property 4: Submitting a message produces a user bubble

*For any* non-empty, non-whitespace message text, submitting it (via Send button or Enter key) should result in a new element with class `chat-bubble--user` appearing in `#chatMessages` whose text content matches the submitted text.

**Validates: Requirements 2.3, 2.4**

---

### Property 5: Input is cleared and send button disabled after submission

*For any* submitted message, immediately after submission `#chatInput` should have an empty value and `#chatSend` should have the `disabled` attribute set.

**Validates: Requirements 2.6**

---

### Property 6: Message list scrolls to bottom after any bubble is appended

*For any* message appended to `#chatMessages` (user or bot), the element's `scrollTop` should equal `scrollHeight - clientHeight` after the append.

**Validates: Requirements 2.7, 3.5**

---

### Property 7: Typing indicator appears within 100ms of submission

*For any* submitted message, within 100ms of the submission the `#chatMessages` container should contain an element with class `chat-typing`.

**Validates: Requirements 3.1**

---

### Property 8: Bot response text matches matchChatbotResponse output

*For any* user input string, the text content of the bot bubble eventually appended to `#chatMessages` should equal `matchChatbotResponse(input, CHATBOT_RESPONSES)` — or `CHATBOT_RESPONSES.default` when that function returns an empty string.

**Validates: Requirements 3.3, 3.4**

---

### Property 9: Chip click submits chip label as user message

*For any* quick-reply chip rendered in the panel, clicking it should produce a user bubble in `#chatMessages` whose text equals the chip's label, following the same flow as a typed submission.

**Validates: Requirements 4.2**

---

### Property 10: Focus moves to input on open, returns to FAB on close

*For any* open/close cycle of the chat panel, `document.activeElement` should be `#chatInput` immediately after opening and `#chatbotFab` immediately after closing.

**Validates: Requirements 5.2, 5.3**

---

### Property 11: Escape key closes panel and returns focus to FAB

*For any* state where the chat panel is open, dispatching a `keydown` event with `key === 'Escape'` should hide the panel and move focus to `#chatbotFab`.

**Validates: Requirements 5.6**

---

### Property 12: chatHistory entries are correct for every submitted message

*For any* sequence of user messages submitted in a session, each message should produce an entry in `chatHistory` with `role: 'user'`, `text` equal to the submitted string, and a `timestamp` that is a `Date` instance. Each bot reply should produce a corresponding entry with `role: 'bot'`.

**Validates: Requirements 6.1, 6.2, 6.3**

---

### Property 13: Reopening panel re-renders all chatHistory messages

*For any* session where N messages have been exchanged, closing and reopening the chat panel should result in `#chatMessages` containing exactly the same number of bubbles as `chatHistory.length`, in the same order.

**Validates: Requirements 6.4**

---

## Error Handling

| Scenario | Handling |
|---|---|
| `matchChatbotResponse` returns `''` | Fall back to `CHATBOT_RESPONSES.default` before rendering the bot bubble |
| `#chatInput`, `#chatMessages`, or other DOM nodes are missing at init time | `initChatbot()` returns early without throwing; logs a warning to console |
| User submits whitespace-only input | Send button remains disabled; submission is never triggered |
| Rapid repeated FAB clicks during typing delay | Each click toggles the panel; any pending typing timeout is cancelled on close to avoid orphaned bot bubbles |
| `chatHistory` grows very large | No cap is enforced (session-only, no persistence); the scroll-to-bottom behaviour keeps UX intact |

---

## Testing Strategy

### Dual approach

Both unit tests and property-based tests are required. They are complementary:

- **Unit tests** cover specific examples, structural assertions, and edge cases that are awkward to express as universal properties.
- **Property-based tests** verify universal invariants across many randomly generated inputs, catching edge cases that hand-written examples miss.

### Unit test examples

- Panel opens on first FAB click (greeting bubble present, `hidden` absent)
- Panel closes via close button
- `#chatPanel` has `role="dialog"`, `aria-modal="true"`, and a non-empty `aria-label`
- `#chatMessages` has `aria-live="polite"`
- `#chatbotFab` has a non-empty `aria-label`
- At least 5 chip buttons are rendered on open, each label in `KNOWN_KEYWORDS`
- Shift+Enter inserts a newline and does not submit
- Default fallback message appears for unrecognised input

### Property-based tests

**Library:** [fast-check](https://github.com/dubzzz/fast-check) (JavaScript)

Each property test must run a minimum of **100 iterations**.

Each test must include a comment tag in the format:
`// Feature: bloomwell-chatbot, Property N: <property text>`

| Property | fast-check arbitraries | Assertion |
|---|---|---|
| P3 — Send button state | `fc.string()` | enabled iff `input.trim() !== ''` |
| P4 — User bubble on submit | `fc.string().filter(s => s.trim())` | bubble with matching text exists |
| P5 — Input cleared after submit | `fc.string().filter(s => s.trim())` | `chatInput.value === ''` and `chatSend.disabled` |
| P6 — Scroll to bottom | `fc.array(fc.string().filter(s => s.trim()), {minLength:1})` | `scrollTop === scrollHeight - clientHeight` |
| P8 — Bot text matches pure function | `fc.string()` | bubble text equals `matchChatbotResponse(input, CHATBOT_RESPONSES)` or default |
| P12 — chatHistory entries | `fc.array(fc.string().filter(s => s.trim()), {minLength:1})` | each entry has correct role, text, Date timestamp |
| P13 — Rerender on reopen | `fc.array(fc.string().filter(s => s.trim()), {minLength:1})` | bubble count equals `chatHistory.length` after close/reopen |

Properties P7 (typing indicator timing), P9 (chip click), P10 (focus management), and P11 (Escape key) are best covered by targeted unit tests using fake timers (`jest.useFakeTimers`) and DOM event simulation, since their inputs are not easily parameterised by arbitrary data.
