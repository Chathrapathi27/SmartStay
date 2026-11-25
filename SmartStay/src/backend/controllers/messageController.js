const db = require("../config/db");
const handleDbError = require("../utils/dbError");

// Validate positive integer IDs.
function isValidId(value) {
  return (
    (typeof value === "number" ||
      (typeof value === "string" && /^\d+$/.test(value))) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
  );
}

// Confirm that the current user belongs to a conversation.
async function isParticipant(conversationId, userId) {
  const [rows] = await db.query(
    `SELECT 1
     FROM conversation_participants
     WHERE conversation_id = ? AND user_id = ?
     LIMIT 1`,
    [conversationId, userId],
  );

  return rows.length > 0;
}

// POST /conversations
// Create or retrieve an existing property or roommate conversation.
exports.createConversation = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { conversationType, propertyId, participantId } = req.body;
    const currentUserId = req.user.userId;

    if (!["property", "roommate"].includes(conversationType)) {
      return res.status(400).json({
        success: false,
        message: "Conversation type must be property or roommate.",
      });
    }

    if (conversationType === "property" && !isValidId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "A valid property ID is required.",
      });
    }

    if (conversationType === "roommate" && !isValidId(participantId)) {
      return res.status(400).json({
        success: false,
        message: "A valid roommate user ID is required.",
      });
    }

    if (
      conversationType === "roommate" &&
      Number(participantId) === Number(currentUserId)
    ) {
      return res.status(400).json({
        success: false,
        message: "You cannot start a conversation with yourself.",
      });
    }

    await connection.beginTransaction();

    let otherUserId;
    let conversationPropertyId = null;

    if (conversationType === "property") {
      if (req.user.role !== "tenant") {
        await connection.rollback();

        return res.status(403).json({
          success: false,
          message: "Only tenants can start a property conversation.",
        });
      }

      const [properties] = await connection.query(
        `SELECT p.property_id, p.owner_id
         FROM properties p
         INNER JOIN users u ON u.user_id = p.owner_id
         WHERE p.property_id = ?
           AND p.deleted_at IS NULL
           AND p.listing_status IN ('available', 'unavailable')
           AND u.role = 'owner'
           AND u.account_status = 'active'`,
        [propertyId],
      );

      if (properties.length === 0) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: "Property or active property owner not found.",
        });
      }

      otherUserId = properties[0].owner_id;
      conversationPropertyId = properties[0].property_id;

      if (Number(otherUserId) === Number(currentUserId)) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: "You cannot start a conversation with yourself.",
        });
      }
    } else {
      if (req.user.role !== "tenant") {
        await connection.rollback();

        return res.status(403).json({
          success: false,
          message: "Only tenants can start roommate conversations.",
        });
      }

      const [users] = await connection.query(
        `SELECT user_id
         FROM users
         WHERE user_id = ?
           AND role = 'tenant'
           AND account_status = 'active'`,
        [participantId],
      );

      if (users.length === 0) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: "Active roommate account not found.",
        });
      }

      otherUserId = users[0].user_id;
    }

    // Reuse an existing conversation between the same two users.
    const [existing] = await connection.query(
      `SELECT c.conversation_id
       FROM conversations c
       INNER JOIN conversation_participants cp1
         ON cp1.conversation_id = c.conversation_id
        AND cp1.user_id = ?
       INNER JOIN conversation_participants cp2
         ON cp2.conversation_id = c.conversation_id
        AND cp2.user_id = ?
       WHERE c.conversation_type = ?
         AND c.property_id <=> ?
         AND (
           SELECT COUNT(*)
           FROM conversation_participants cp
           WHERE cp.conversation_id = c.conversation_id
         ) = 2
       LIMIT 1`,
      [currentUserId, otherUserId, conversationType, conversationPropertyId],
    );

    if (existing.length > 0) {
      await connection.commit();

      return res.status(200).json({
        success: true,
        message: "Conversation already exists.",
        conversationId: existing[0].conversation_id,
      });
    }

    const [result] = await connection.query(
      `INSERT INTO conversations
       (conversation_type, property_id, created_by)
       VALUES (?, ?, ?)`,
      [conversationType, conversationPropertyId, currentUserId],
    );

    const conversationId = result.insertId;

    await connection.query(
      `INSERT INTO conversation_participants
       (conversation_id, user_id)
       VALUES (?, ?), (?, ?)`,
      [conversationId, currentUserId, conversationId, otherUserId],
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Conversation created successfully.",
      conversationId,
    });
  } catch (error) {
    await connection.rollback();
    return handleDbError(error, res);
  } finally {
    connection.release();
  }
};

// GET /conversations
// List conversations belonging to the authenticated user.
exports.getConversations = async (req, res) => {
  try {
    const currentUserId = req.user.userId;

    const [rows] = await db.query(
      `SELECT
         c.conversation_id,
         c.conversation_type,
         c.property_id,
         c.updated_at,
         other.user_id AS other_user_id,
         other.first_name AS other_first_name,
         other.last_name AS other_last_name,
         (
           SELECT m.message_text
           FROM messages m
           WHERE m.conversation_id = c.conversation_id
           ORDER BY m.message_id DESC
           LIMIT 1
         ) AS last_message,
         (
           SELECT m.created_at
           FROM messages m
           WHERE m.conversation_id = c.conversation_id
           ORDER BY m.message_id DESC
           LIMIT 1
         ) AS last_message_at,
         (
           SELECT COUNT(*)
           FROM messages m
           WHERE m.conversation_id = c.conversation_id
             AND m.sender_id <> ?
             AND (
               cp.last_read_at IS NULL
               OR m.created_at > cp.last_read_at
             )
         ) AS unread_count
       FROM conversations c
       INNER JOIN conversation_participants cp
         ON cp.conversation_id = c.conversation_id
        AND cp.user_id = ?
       INNER JOIN conversation_participants other_cp
         ON other_cp.conversation_id = c.conversation_id
        AND other_cp.user_id <> ?
       INNER JOIN users other
         ON other.user_id = other_cp.user_id
       ORDER BY c.updated_at DESC`,
      [currentUserId, currentUserId, currentUserId],
    );

    return res.status(200).json({
      success: true,
      conversations: rows,
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// GET /conversations/:conversationId
// Get conversation details.
exports.getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user.userId;

    if (!isValidId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (!(await isParticipant(conversationId, currentUserId))) {
      return res.status(403).json({
        success: false,
        message: "You are not a participant in this conversation.",
      });
    }

    const [rows] = await db.query(
      `SELECT
         c.conversation_id,
         c.conversation_type,
         c.property_id,
         c.created_by,
         c.created_at,
         c.updated_at,
         u.user_id AS other_user_id,
         u.first_name AS other_first_name,
         u.last_name AS other_last_name
       FROM conversations c
       INNER JOIN conversation_participants cp
         ON cp.conversation_id = c.conversation_id
        AND cp.user_id <> ?
       INNER JOIN users u ON u.user_id = cp.user_id
       WHERE c.conversation_id = ?`,
      [currentUserId, conversationId],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      conversation: rows[0],
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// GET /conversations/:conversationId/messages
// Retrieve conversation messages, with optional pagination.
exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user.userId;

    if (!isValidId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (!(await isParticipant(conversationId, currentUserId))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view these messages.",
      });
    }

    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 50, 1),
      100,
    );

    const beforeMessageId = req.query.beforeMessageId;

    if (beforeMessageId !== undefined && !isValidId(beforeMessageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid beforeMessageId.",
      });
    }

    let sql = `
      SELECT
        m.message_id,
        m.conversation_id,
        m.sender_id,
        m.message_text,
        m.created_at,
        u.first_name AS sender_first_name,
        u.last_name AS sender_last_name
      FROM messages m
      INNER JOIN users u ON u.user_id = m.sender_id
      WHERE m.conversation_id = ?
    `;

    const params = [conversationId];

    if (beforeMessageId !== undefined) {
      sql += " AND m.message_id < ?";
      params.push(beforeMessageId);
    }

    sql += " ORDER BY m.message_id DESC LIMIT ?";
    params.push(limit);

    const [rows] = await db.query(sql, params);

    return res.status(200).json({
      success: true,
      messages: rows.reverse(),
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// POST /conversations/:conversationId/messages
// Send a message as the authenticated user.
exports.sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { messageText } = req.body;
    const currentUserId = req.user.userId;

    if (!isValidId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (typeof messageText !== "string" || messageText.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: "Message text cannot be empty.",
      });
    }

    if (!(await isParticipant(conversationId, currentUserId))) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to send messages in this conversation.",
      });
    }

    const [result] = await db.query(
      `INSERT INTO messages
       (conversation_id, sender_id, message_text)
       VALUES (?, ?, ?)`,
      [conversationId, currentUserId, messageText.trim()],
    );

    // Update the conversation timestamp so it appears at the top of the inbox.
    await db.query(
      `UPDATE conversations
       SET updated_at = CURRENT_TIMESTAMP
       WHERE conversation_id = ?`,
      [conversationId],
    );

    const [messages] = await db.query(
      `SELECT
         m.message_id,
         m.conversation_id,
         m.sender_id,
         m.message_text,
         m.created_at,
         u.first_name AS sender_first_name,
         u.last_name AS sender_last_name
       FROM messages m
       INNER JOIN users u ON u.user_id = m.sender_id
       WHERE m.message_id = ?`,
      [result.insertId],
    );

    return res.status(201).json({
      success: true,
      message: "Message sent successfully.",
      sentMessage: messages[0],
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};

// PATCH /conversations/:conversationId/read
// Mark the current user's conversation messages as read.
exports.markConversationRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user.userId;

    if (!isValidId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (!(await isParticipant(conversationId, currentUserId))) {
      return res.status(403).json({
        success: false,
        message: "You are not a participant in this conversation.",
      });
    }

    await db.query(
      `UPDATE conversation_participants
       SET last_read_at = CURRENT_TIMESTAMP
       WHERE conversation_id = ? AND user_id = ?`,
      [conversationId, currentUserId],
    );

    return res.status(200).json({
      success: true,
      message: "Conversation marked as read.",
    });
  } catch (error) {
    return handleDbError(error, res);
  }
};
