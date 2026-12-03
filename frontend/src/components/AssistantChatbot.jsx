import { useEffect, useRef, useState } from "react";
import { sendAssistantMessage } from "../services/assistantApi";

const QUICK_PROMPTS = [
  { icon: "🚜", label: "All Machine Rates", query: "What equipment is available and what are the rental rates?" },
  { icon: "🏗️", label: "Foundation & Basements", query: "What equipment do I need to dig a basement and house foundation?" },
  { icon: "📍", label: "50 km Radius & Kerala", query: "Can I book equipment in Kozhikode or Payyoli, and how does the 50 km radius limit work?" },
  { icon: "🛡️", label: "Admin Approval & RC", query: "Why is my vehicle pending document verification and how does admin approve it?" },
  { icon: "📅", label: "How to Book", query: "How do I book equipment using my current location?" },
  { icon: "💳", label: "Payment & Settlement", query: "What payment methods are supported and can I pay cash on site?" },
];

function renderFormattedContent(text) {
  if (!text) return null;
  const lines = text.split("\n");

  return (
    <div className="assistant-bubble-content">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="assistant-bubble-spacer" />;

        // Headers
        if (trimmed.startsWith("### ")) {
          return <h4 key={idx} className="assistant-bubble-h4">{trimmed.replace("### ", "")}</h4>;
        }

        // Bullet point
        const isBullet = trimmed.startsWith("•") || trimmed.startsWith("- ") || trimmed.startsWith("* ");
        const cleanLine = isBullet ? trimmed.replace(/^(•|-|\*)\s*/, "") : trimmed;

        // Parse bold **text**
        const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
        const formattedSpans = parts.map((part, pIdx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return <em key={pIdx}>{part.slice(1, -1)}</em>;
          }
          return part;
        });

        if (isBullet) {
          return (
            <div key={idx} className="assistant-bubble-bullet">
              <span className="assistant-bullet-dot">▸</span>
              <span>{formattedSpans}</span>
            </div>
          );
        }

        return <p key={idx} className="assistant-bubble-p">{formattedSpans}</p>;
      })}
    </div>
  );
}

function AssistantChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const messageList = useRef(null);

  useEffect(() => {
    if (messageList.current) {
      messageList.current.scrollTop = messageList.current.scrollHeight;
    }
  }, [busy, messages, isOpen]);

  async function handleSend(textToSend) {
    const content = (textToSend || draft).trim();
    if (!content || busy) return;

    const conversation = [...messages, { role: "user", content }].slice(-12);
    setMessages(conversation);
    setDraft("");
    setError("");
    setBusy(true);

    try {
      const result = await sendAssistantMessage(conversation);
      setMessages([...conversation, { role: "assistant", content: result.reply }].slice(-12));
    } catch (requestError) {
      setError(requestError.message || "The assistant could not respond. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    handleSend();
  }

  function handleReset() {
    setMessages([]);
    setError("");
  }

  return (
    <div className="assistant-widget">
      {isOpen && (
        <section
          className="assistant-panel"
          id="assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="assistant-title"
        >
          <header className="assistant-header">
            <div className="assistant-avatar" aria-hidden="true">
              <span className="assistant-avatar-icon">🤖</span>
            </div>
            <div className="assistant-title-group">
              <div className="assistant-title-row">
                <h2 id="assistant-title">ConstructGo AI Advisor</h2>
                <span className="assistant-online-badge">
                  <span className="assistant-online-dot"></span> Online
                </span>
              </div>
              <p>Trained Heavy Equipment & Rental Expert</p>
            </div>
            <div className="assistant-header-actions">
              {messages.length > 0 && (
                <button
                  className="assistant-reset-btn"
                  type="button"
                  onClick={handleReset}
                  title="Clear conversation"
                  aria-label="Clear chat"
                >
                  ↺
                </button>
              )}
              <button
                className="assistant-close"
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
              >
                ×
              </button>
            </div>
          </header>

          <div className="assistant-messages" ref={messageList} aria-live="polite">
            <div className="assistant-message assistant-message-bot">
              <p className="assistant-welcome-heading">👋 <strong>Welcome to ConstructGo Assistant!</strong></p>
              <p className="assistant-welcome-text">
                I can help you explore equipment specs, rental rates, one-click GPS bookings, payments, and fleet onboarding.
              </p>
            </div>

            {messages.length === 0 && (
              <div className="assistant-prompts-wrapper">
                <span className="assistant-prompts-label">Quick topics:</span>
                <div className="assistant-prompts-grid">
                  {QUICK_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="assistant-prompt-chip"
                      onClick={() => handleSend(prompt.query)}
                      disabled={busy}
                    >
                      <span className="prompt-icon">{prompt.icon}</span>
                      <span className="prompt-label">{prompt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                className={`assistant-message${message.role === "user" ? " assistant-message-user" : " assistant-message-bot"}`}
                key={`${index}-${message.role}`}
              >
                {message.role === "assistant" ? renderFormattedContent(message.content) : message.content}
              </div>
            ))}

            {busy && (
              <div className="assistant-typing" role="status">
                <span className="assistant-typing-dot"></span>
                <span className="assistant-typing-dot"></span>
                <span className="assistant-typing-dot"></span>
                <span>ConstructGo AI is thinking…</span>
              </div>
            )}
            {error && <p className="assistant-error" role="alert">{error}</p>}
          </div>

          <form className="assistant-compose" onSubmit={handleSubmit}>
            <input
              aria-label="Message the ConstructGo assistant"
              maxLength={2000}
              placeholder="Ask about JCB rates, basement digging, 50 km radius, admin approval…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={busy}
            />
            <button type="submit" disabled={busy || !draft.trim()} aria-label="Send message">
              ➤
            </button>
          </form>
          <div className="assistant-footer-bar">
            <span>Powered by ConstructGo Domain Knowledge Base</span>
          </div>
        </section>
      )}

      <button
        className={`assistant-toggle${isOpen ? " is-open" : ""}`}
        type="button"
        aria-expanded={isOpen}
        aria-controls="assistant-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="assistant-toggle-icon" aria-hidden="true">{isOpen ? "✕" : "💬"}</span>
        <span className="assistant-toggle-text">{isOpen ? "Close" : "Ask AI Assistant"}</span>
        {!isOpen && <span className="assistant-pulse-ring"></span>}
      </button>
    </div>
  );
}

export default AssistantChatbot;
