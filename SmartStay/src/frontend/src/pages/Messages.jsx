import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { messageApi } from "../services/messageApi";

import ConversationList from "../components/messaging/ConversationList";
import ChatWindow from "../components/messaging/ChatWindow";

export default function Messages() {
  const { token, user } = useAuth();
  const location = useLocation();
  const requestedConversationId = location.state?.conversationId;
  const selectionRequestRef = useRef(0);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);

  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    if (!token) {
      setLoadingConversations(false);
      return;
    }

    try {
      setError("");
      const result = await messageApi.getConversations(token);
      setConversations(result);

      return result;
    } catch (err) {
      setError(err.message || "Unable to load conversations.");
      return [];
    } finally {
      setLoadingConversations(false);
    }
  }, [token]);

  const selectConversation = useCallback(
    async (conversation) => {
      if (!token || !conversation) return;

      const requestId = ++selectionRequestRef.current;
      const conversationId = conversation.conversation_id;

      setSelectedConversation(conversation);
      setMessages([]);
      setLoadingMessages(true);
      setError("");

      try {
        const [details, history] = await Promise.all([
          messageApi.getConversation(conversationId, token),
          messageApi.getMessages(conversationId, token),
        ]);

        // Ignore responses from an older selection.
        if (requestId !== selectionRequestRef.current) return;

        setSelectedConversation({
          ...conversation,
          ...details,
        });

        setMessages(history);

        await messageApi.markAsRead(conversationId, token);

        if (requestId !== selectionRequestRef.current) return;

        setConversations((current) =>
          current.map((item) =>
            String(item.conversation_id) === String(conversationId)
              ? { ...item, unread_count: 0 }
              : item,
          ),
        );
      } catch (err) {
        if (requestId === selectionRequestRef.current) {
          setError(err.message || "Unable to load this conversation.");
        }
      } finally {
        if (requestId === selectionRequestRef.current) {
          setLoadingMessages(false);
        }
      }
    },
    [token],
  );

  useEffect(() => {
    let cancelled = false;

    async function initializeMessages() {
      const loadedConversations = await loadConversations();

      if (cancelled || !requestedConversationId) return;

      const targetConversation = loadedConversations.find(
        (conversation) =>
          String(conversation.conversation_id) ===
          String(requestedConversationId),
      );

      if (targetConversation) {
        await selectConversation(targetConversation);
      } else {
        setError("The requested conversation could not be found.");
      }
    }

    initializeMessages();

    return () => {
      cancelled = true;
    };
  }, [loadConversations, selectConversation, requestedConversationId]);

  // Automatically refresh conversations and messages every 5 seconds.
  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let refreshing = false;

    async function refreshMessages() {
      if (refreshing) return;

      refreshing = true;

      try {
        const updatedConversations = await messageApi.getConversations(token);

        if (cancelled) return;

        setConversations(updatedConversations);

        const conversationId = selectedConversation?.conversation_id;

        if (!conversationId) return;

        const updatedMessages = await messageApi.getMessages(
          conversationId,
          token,
        );

        if (cancelled) return;

        // Do not update the chat if the user has switched conversations.
        setMessages((current) => {
          if (
            String(selectedConversation?.conversation_id) !==
            String(conversationId)
          ) {
            return current;
          }

          return updatedMessages;
        });

        await messageApi.markAsRead(conversationId, token);

        if (cancelled) return;

        setConversations((current) =>
          current.map((item) =>
            String(item.conversation_id) === String(conversationId)
              ? { ...item, unread_count: 0 }
              : item,
          ),
        );
      } catch (err) {
        console.error("Automatic message refresh failed:", err);
      } finally {
        refreshing = false;
      }
    }

    const intervalId = setInterval(refreshMessages, 5000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [token, selectedConversation?.conversation_id]);

  const handleSendMessage = async (messageText) => {
    if (!selectedConversation || !token) return;

    setSending(true);
    setError("");

    try {
      const result = await messageApi.sendMessage(
        selectedConversation.conversation_id,
        messageText,
        token,
      );

      if (result.sentMessage) {
        setMessages((current) => [...current, result.sentMessage]);
      }

      await loadConversations();
    } catch (err) {
      setError(err.message || "Unable to send message.");
      throw err;
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <main className="messages-page">
        <p>Please sign in to access your messages.</p>
      </main>
    );
  }

  return (
    <main className="messages-page">
      <div className="messages-page-heading">
        <div>
          <h1>Messages</h1>
          <p>Connect with property owners and potential roommates.</p>
        </div>

        <button
          type="button"
          onClick={loadConversations}
          disabled={loadingConversations}
        >
          {loadingConversations ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="messages-error" role="alert">
          {error}
        </div>
      )}

      <div className="messages-layout">
        <aside className="messages-sidebar">
          <h2>Conversations</h2>

          <ConversationList
            conversations={conversations}
            selectedConversationId={selectedConversation?.conversation_id}
            onSelectConversation={selectConversation}
            loading={loadingConversations}
          />
        </aside>

        <section className="messages-main">
          <ChatWindow
            conversation={selectedConversation}
            messages={messages}
            currentUserId={user.id}
            onSendMessage={handleSendMessage}
            loading={loadingMessages}
            sending={sending}
          />
        </section>
      </div>
    </main>
  );
}
