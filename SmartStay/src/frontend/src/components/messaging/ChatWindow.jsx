import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";

export default function ChatWindow({
  conversation,
  messages = [],
  currentUserId,
  onSendMessage,
  loading = false,
  sending = false,
}) {
  const [messageText, setMessageText] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  async function handleSubmit(event) {
    event.preventDefault();

    const text = messageText.trim();

    if (!text || sending) return;

    try {
      await onSendMessage(text);
      setMessageText("");
    } catch (error) {
      // The parent component displays the API error.
    }
  }

  if (!conversation) {
    return (
      <div className="chat-empty-state">
        <h2>Welcome to SmartStay Messages</h2>
        <p>Select a conversation to start messaging.</p>
      </div>
    );
  }

  const participantName = [
    conversation.other_first_name,
    conversation.other_last_name,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className="chat-window">
      <header className="chat-header">
        <div className="chat-header-avatar">
          {(participantName || "S").charAt(0).toUpperCase()}
        </div>

        <div>
          <h3>{participantName || "SmartStay User"}</h3>
          <span>
            {conversation.conversation_type === "property"
              ? "Property conversation"
              : "Roommate conversation"}
          </span>
        </div>
      </header>

      <div className="chat-messages">
        {loading ? (
          <div className="chat-loading">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="chat-no-messages">
            No messages yet. Start the conversation!
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.message_id}
              message={message}
              currentUserId={currentUserId}
            />
          ))
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={messageText}
          onChange={(event) => setMessageText(event.target.value)}
          placeholder="Write a message..."
          aria-label="Write a message"
          maxLength={5000}
          disabled={sending}
        />

        <button type="submit" disabled={!messageText.trim() || sending}>
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );
}
