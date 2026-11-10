export default function ConversationList({
  conversations = [],
  selectedConversationId,
  onSelectConversation,
  loading = false,
}) {
  function getDisplayName(conversation) {
    const name = [conversation.other_first_name, conversation.other_last_name]
      .filter(Boolean)
      .join(" ");

    return name || "SmartStay User";
  }

  function getConversationType(conversation) {
    return conversation.conversation_type === "property"
      ? "Property"
      : "Roommate";
  }

  if (loading) {
    return (
      <div className="conversation-list-state">Loading conversations...</div>
    );
  }

  if (!conversations.length) {
    return (
      <div className="conversation-list-state">
        <h3>No conversations yet</h3>
        <p>Your property and roommate messages will appear here.</p>
      </div>
    );
  }

  return (
    <div className="conversation-list">
      {conversations.map((conversation) => {
        const isSelected =
          String(conversation.conversation_id) ===
          String(selectedConversationId);

        return (
          <button
            key={conversation.conversation_id}
            type="button"
            className={`conversation-item ${
              isSelected ? "conversation-item-selected" : ""
            }`}
            onClick={() => onSelectConversation(conversation)}
          >
            <div className="conversation-avatar">
              {getDisplayName(conversation).charAt(0).toUpperCase()}
            </div>

            <div className="conversation-info">
              <div className="conversation-heading">
                <h4>{getDisplayName(conversation)}</h4>

                {Number(conversation.unread_count) > 0 && (
                  <span className="conversation-unread">
                    {conversation.unread_count}
                  </span>
                )}
              </div>

              <span className="conversation-type">
                {getConversationType(conversation)}
                {conversation.property_id
                  ? ` · Property #${conversation.property_id}`
                  : ""}
              </span>

              <p className="conversation-last-message">
                {conversation.last_message || "Start a conversation"}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
