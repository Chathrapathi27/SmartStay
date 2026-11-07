export default function MessageBubble({ message, currentUserId }) {
  const isMine = String(message.sender_id) === String(currentUserId);

  const messageTime = message.created_at
    ? new Date(message.created_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      className={`message-row ${
        isMine ? "message-row-mine" : "message-row-other"
      }`}
    >
      <div
        className={`message-bubble ${
          isMine ? "message-bubble-mine" : "message-bubble-other"
        }`}
      >
        {!isMine && (
          <div className="message-sender">
            {[message.sender_first_name, message.sender_last_name]
              .filter(Boolean)
              .join(" ")}
          </div>
        )}

        <p className="message-text">{message.message_text}</p>

        <span className="message-time">{messageTime}</span>
      </div>
    </div>
  );
}
