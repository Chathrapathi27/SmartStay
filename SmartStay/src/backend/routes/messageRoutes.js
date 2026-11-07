const express = require("express");
const router = express.Router();

const { authenticateToken } = require("../middleware/authMiddleware");
const messageController = require("../controllers/messageController");

// All messaging endpoints require an authenticated user.
router.use(authenticateToken);

// Conversation endpoints
router.post("/conversations", messageController.createConversation);
router.get("/conversations", messageController.getConversations);
router.get("/conversations/:conversationId", messageController.getConversation);

// Message endpoints
router.get(
  "/conversations/:conversationId/messages",
  messageController.getMessages,
);

router.post(
  "/conversations/:conversationId/messages",
  messageController.sendMessage,
);

// Read-status endpoint
router.patch(
  "/conversations/:conversationId/read",
  messageController.markConversationRead,
);

module.exports = router;
