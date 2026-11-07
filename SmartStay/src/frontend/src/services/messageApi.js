import { IS_DEMO, request } from "./api";

// Keep messaging connected to the existing SmartStay API configuration.
function ensureApiMode() {
  if (IS_DEMO) {
    throw new Error(
      "Messaging requires API mode. Set VITE_DATA_MODE=api in your frontend environment.",
    );
  }
}

function validateId(id, fieldName = "ID") {
  if (id === undefined || id === null || String(id).trim() === "") {
    throw new Error(`${fieldName} is required.`);
  }

  return encodeURIComponent(String(id));
}

export const messageApi = {
  // GET /messages/conversations
  async getConversations(token) {
    ensureApiMode();

    const result = await request("/messages/conversations", {
      token,
      method: "GET",
    });

    return result.conversations || [];
  },

  // POST /messages/conversations
  async createConversation(data, token) {
    ensureApiMode();

    return request("/messages/conversations", {
      method: "POST",
      token,
      body: data,
    });
  },

  // GET /messages/conversations/:conversationId
  async getConversation(conversationId, token) {
    ensureApiMode();

    const id = validateId(conversationId, "Conversation ID");

    const result = await request(`/messages/conversations/${id}`, {
      method: "GET",
      token,
    });

    return result.conversation;
  },

  // GET /messages/conversations/:conversationId/messages
  async getMessages(conversationId, token, options = {}) {
    ensureApiMode();

    const id = validateId(conversationId, "Conversation ID");

    const params = new URLSearchParams();

    if (options.limit !== undefined) {
      params.set("limit", String(options.limit));
    }

    if (options.beforeMessageId !== undefined) {
      params.set("beforeMessageId", String(options.beforeMessageId));
    }

    const query = params.toString();
    const path = `/messages/conversations/${id}/messages${
      query ? `?${query}` : ""
    }`;

    const result = await request(path, {
      method: "GET",
      token,
    });

    return result.messages || [];
  },

  // POST /messages/conversations/:conversationId/messages
  async sendMessage(conversationId, messageText, token) {
    ensureApiMode();

    const id = validateId(conversationId, "Conversation ID");

    if (typeof messageText !== "string" || !messageText.trim()) {
      throw new Error("Please enter a message.");
    }

    return request(`/messages/conversations/${id}/messages`, {
      method: "POST",
      token,
      body: {
        messageText: messageText.trim(),
      },
    });
  },

  // PATCH /messages/conversations/:conversationId/read
  async markAsRead(conversationId, token) {
    ensureApiMode();

    const id = validateId(conversationId, "Conversation ID");

    return request(`/messages/conversations/${id}/read`, {
      method: "PATCH",
      token,
    });
  },
};
