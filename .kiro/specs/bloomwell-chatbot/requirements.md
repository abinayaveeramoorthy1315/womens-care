# Requirements Document

## Introduction

The BloomWell Chatbot is an interactive wellness assistant embedded in the BloomWell app. It provides users with keyword-matched responses on topics such as nutrition, sleep, stress, exercise, and hormonal health. The chatbot is surfaced via a floating action button (FAB) that opens a slide-up chat panel. The feature wires up the existing UI scaffold and `matchChatbotResponse` logic into a fully functional conversational experience, including a typing indicator, quick-reply chips, and keyboard support.

## Glossary

- **Chatbot**: The BloomWell wellness assistant that responds to user messages using keyword matching.
- **Chat_Panel**: The slide-up dialog (`#chatPanel`) that contains the message list, input area, and quick-reply chips.
- **FAB**: The floating action button (`#chatbotFab`) used to open and close the Chat_Panel.
- **Message_List**: The scrollable container (`#chatMessages`) that displays the conversation history.
- **Typing_Indicator**: A temporary animated element shown in the Message_List while the Chatbot is preparing a response.
- **Quick_Reply_Chip**: A pre-defined suggestion button rendered below the Message_List that the user can tap to send a common query.
- **Chat_Input**: The textarea (`#chatInput`) where the user types a message.
- **Send_Button**: The button (`#chatSend`) that submits the user's message.
- **CHATBOT_RESPONSES**: The existing keyword-to-response map defined in `app.js`.
- **matchChatbotResponse**: The existing pure function that selects a response string from `CHATBOT_RESPONSES` based on user input.

---

## Requirements

### Requirement 1: Open and Close the Chat Panel

**User Story:** As a user, I want to open and close the chat panel by clicking the FAB, so that I can access the chatbot without it cluttering the screen when I don't need it.

#### Acceptance Criteria

1. WHEN the user clicks the FAB, THE Chat_Panel SHALL become visible by removing the `hidden` attribute.
2. WHEN the Chat_Panel is open and the user clicks the FAB, THE Chat_Panel SHALL be hidden by setting the `hidden` attribute.
3. WHEN the user clicks the close button (`#chatClose`) inside the Chat_Panel, THE Chat_Panel SHALL be hidden by setting the `hidden` attribute.
4. WHEN the Chat_Panel opens, THE FAB SHALL update its `aria-expanded` attribute to `"true"`.
5. WHEN the Chat_Panel closes, THE FAB SHALL update its `aria-expanded` attribute to `"false"`.
6. WHEN the Chat_Panel opens for the first time in a session, THE Chatbot SHALL append a greeting message to the Message_List.

---

### Requirement 2: Send a Message

**User Story:** As a user, I want to type a message and send it, so that I can ask the chatbot a wellness question.

#### Acceptance Criteria

1. WHEN the Chat_Input contains one or more non-whitespace characters, THE Send_Button SHALL have its `disabled` attribute removed.
2. WHEN the Chat_Input is empty or contains only whitespace, THE Send_Button SHALL have its `disabled` attribute set.
3. WHEN the user clicks the Send_Button, THE Chatbot SHALL append the user's message as a user-role bubble to the Message_List.
4. WHEN the user presses the Enter key (without Shift) while the Chat_Input is focused, THE Chatbot SHALL submit the message as if the Send_Button was clicked.
5. WHEN the user presses Shift+Enter while the Chat_Input is focused, THE Chat_Input SHALL insert a newline character instead of submitting.
6. WHEN a message is submitted, THE Chat_Input SHALL be cleared and the Send_Button SHALL be disabled.
7. WHEN a message is appended to the Message_List, THE Message_List SHALL scroll to show the latest message.

---

### Requirement 3: Receive a Bot Response

**User Story:** As a user, I want to see a bot response after sending a message, so that I receive relevant wellness guidance.

#### Acceptance Criteria

1. WHEN the user submits a message, THE Chatbot SHALL display a Typing_Indicator in the Message_List within 100ms of the message being sent.
2. WHEN the Typing_Indicator is displayed, THE Chatbot SHALL remove it and append the bot response bubble after a delay of 800ms to 1200ms.
3. THE Chatbot SHALL derive the bot response text by calling `matchChatbotResponse` with the user's input and `CHATBOT_RESPONSES`.
4. WHEN `matchChatbotResponse` returns an empty string, THE Chatbot SHALL display the `CHATBOT_RESPONSES.default` fallback message.
5. WHEN a bot response bubble is appended, THE Message_List SHALL scroll to show the latest message.

---

### Requirement 4: Quick-Reply Chips

**User Story:** As a user, I want to see suggested topic chips, so that I can quickly ask about common wellness topics without typing.

#### Acceptance Criteria

1. WHEN the Chat_Panel opens, THE Chatbot SHALL render a set of Quick_Reply_Chips covering at least 5 distinct wellness topics drawn from `KNOWN_KEYWORDS`.
2. WHEN the user clicks a Quick_Reply_Chip, THE Chatbot SHALL submit that chip's label text as a user message, following the same flow as Requirement 2 (user bubble → typing indicator → bot response).
3. WHEN a Quick_Reply_Chip is clicked, THE Chat_Input SHALL remain empty after the chip message is submitted.

---

### Requirement 5: Accessibility and Keyboard Support

**User Story:** As a user relying on keyboard navigation or assistive technology, I want the chatbot to be fully operable without a mouse, so that I can use it regardless of my input method.

#### Acceptance Criteria

1. THE Chat_Panel SHALL carry `role="dialog"`, `aria-modal="true"`, and an `aria-label` describing its purpose.
2. WHEN the Chat_Panel opens, THE Chatbot SHALL move focus to the Chat_Input.
3. WHEN the Chat_Panel closes, THE Chatbot SHALL return focus to the FAB.
4. THE Message_List SHALL carry `aria-live="polite"` so that screen readers announce new messages.
5. THE FAB SHALL carry an `aria-label` that describes its action (e.g., "Open wellness chatbot").
6. WHEN the Chat_Panel is open, pressing the Escape key SHALL close the Chat_Panel and return focus to the FAB.

---

### Requirement 6: Chat History (In-Memory)

**User Story:** As a user, I want my conversation to persist while the panel is open, so that I can scroll back and review earlier messages in the same session.

#### Acceptance Criteria

1. THE Chatbot SHALL maintain an in-memory `chatHistory` array containing each message with its `role` (`"user"` or `"bot"`), `text`, and `timestamp`.
2. WHEN a user message is submitted, THE Chatbot SHALL push a corresponding entry to `chatHistory` before rendering the bubble.
3. WHEN a bot response is resolved, THE Chatbot SHALL push a corresponding entry to `chatHistory` before rendering the bubble.
4. WHEN the Chat_Panel is closed and reopened within the same session, THE Message_List SHALL re-render all messages from `chatHistory`.
