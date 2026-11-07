
USE smartstay;

-- Conversations
CREATE TABLE IF NOT EXISTS conversations (
    conversation_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_type ENUM('property', 'roommate') NOT NULL,
    property_id BIGINT UNSIGNED NULL,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (conversation_id),

    CONSTRAINT fk_conversations_property
        FOREIGN KEY (property_id)
        REFERENCES properties(property_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT fk_conversations_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT chk_conversation_property
        CHECK (
            (conversation_type = 'property' AND property_id IS NOT NULL)
            OR
            (conversation_type = 'roommate' AND property_id IS NULL)
        ),

    INDEX idx_conversations_property (property_id),
    INDEX idx_conversations_updated (updated_at)
) ENGINE=InnoDB;


-- Conversation Participants
CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_read_at DATETIME NULL,

    PRIMARY KEY (conversation_id, user_id),

    CONSTRAINT fk_participants_conversation
        FOREIGN KEY (conversation_id)
        REFERENCES conversations(conversation_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,

    CONSTRAINT fk_participants_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    INDEX idx_participants_user (user_id)
) ENGINE=InnoDB;


-- Messages
CREATE TABLE IF NOT EXISTS messages (
    message_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    conversation_id BIGINT UNSIGNED NOT NULL,
    sender_id BIGINT UNSIGNED NOT NULL,
    message_text TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (message_id),

    CONSTRAINT fk_messages_conversation
        FOREIGN KEY (conversation_id)
        REFERENCES conversations(conversation_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,

    CONSTRAINT fk_messages_sender
        FOREIGN KEY (sender_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT chk_message_not_empty
        CHECK (CHAR_LENGTH(TRIM(message_text)) > 0),

    INDEX idx_messages_conversation (conversation_id, message_id),
    INDEX idx_messages_sender (sender_id)
) ENGINE=InnoDB;
