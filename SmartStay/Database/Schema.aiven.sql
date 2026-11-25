
-- users: one row per account (tenant, property owner or administrator)

CREATE TABLE users (

  user_id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  last_name       VARCHAR(120)    NOT NULL,
  first_name      VARCHAR(120)    NOT NULL,
  email           VARCHAR(255)    NOT NULL,
  password_hash   VARCHAR(255)    NOT NULL COMMENT 'bcrypt/argon2 hash only, never the plain password',
  phone           VARCHAR(20)     NULL,
  role            ENUM('tenant','owner','admin') NOT NULL DEFAULT 'tenant',
  account_status  ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  email_verified  BOOLEAN         NOT NULL DEFAULT FALSE,
  last_login_at   DATETIME        NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT pk_users           PRIMARY KEY (user_id),
  CONSTRAINT uq_users_email     UNIQUE (email),
  CONSTRAINT chk_users_email    CHECK (email LIKE '%_@_%._%'),
  CONSTRAINT chk_users_name CHECK (
    CHAR_LENGTH(first_name) >= 2
    AND CHAR_LENGTH(last_name) >= 2
),
  CONSTRAINT chk_users_phone    CHECK (phone IS NULL OR phone REGEXP '^[0-9+() -]{7,20}$'),

  -- admin dashboard: list users by role and status
  INDEX idx_users_role_status (role, account_status)
) ENGINE=InnoDB;

-- profiles: personal, lifestyle, housing and roommate-preference data.
-- One-to-one with users: user_id is both the primary key and the
-- foreign key, so a user can have at most one profile.

CREATE TABLE profiles (
  user_id               BIGINT UNSIGNED NOT NULL,

  -- personal data (FR-13)
  date_of_birth         DATE            NULL,
  gender                ENUM('male','female','prefer_not_to_say') NULL,
  occupation            ENUM('student','working_professional','other') NULL,
  university            VARCHAR(150)    NULL,
  bio                   VARCHAR(1000)   NULL,
  profile_photo_url     VARCHAR(500)    NULL,

  -- housing needs: budget, preferred location, move-in (FR-02, FR-13)
  budget_min            DECIMAL(10,2)   NULL,
  budget_max            DECIMAL(10,2)   NULL,
  preferred_city        VARCHAR(100)    NULL,
  preferred_area        VARCHAR(150)    NULL COMMENT 'neighbourhood, campus or zip',
  move_in_date          DATE            NULL,
  rooms_needed          TINYINT UNSIGNED NULL,

  -- lifestyle, hobbies and schedule (FR-13, FR-15)
  cleanliness_level     TINYINT UNSIGNED NULL COMMENT '1 = relaxed .. 5 = very tidy',
  sleep_schedule        ENUM('early_bird','night_owl','flexible') NULL,
  study_work_schedule   ENUM('day','evening','night','mixed') NULL,
  smoking               ENUM('non_smoker','outside_only','smoker') NULL,
  drinking              ENUM('never','socially','regularly') NULL,
  has_pets              BOOLEAN         NULL,
  guests_frequency      ENUM('rarely','sometimes','often') NULL,
  hobbies               JSON            NULL COMMENT 'array of strings, e.g. ["reading","cooking"]',

  -- roommate preferences (FR-14); NULL / 'any' means no preference
  looking_for_roommate  BOOLEAN         NOT NULL DEFAULT FALSE,
  pref_roommate_gender  ENUM('male','female','any') NOT NULL DEFAULT 'any',
  pref_age_min          TINYINT UNSIGNED NULL,
  pref_age_max          TINYINT UNSIGNED NULL,
  pref_min_cleanliness  TINYINT UNSIGNED NULL,
  pref_smoking_ok       BOOLEAN         NULL,
  pref_pets_ok          BOOLEAN         NULL,
  pref_notes            VARCHAR(1000)   NULL,

  created_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT pk_profiles            PRIMARY KEY (user_id),
  CONSTRAINT fk_profiles_user       FOREIGN KEY (user_id)
                                    REFERENCES users (user_id)
                                    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_profiles_budget    CHECK (budget_min IS NULL OR budget_max IS NULL OR budget_min <= budget_max),
  CONSTRAINT chk_profiles_budget_pos CHECK ((budget_min IS NULL OR budget_min >= 0) AND (budget_max IS NULL OR budget_max >= 0)),
  CONSTRAINT chk_profiles_clean     CHECK (cleanliness_level IS NULL OR cleanliness_level BETWEEN 1 AND 5),
  CONSTRAINT chk_profiles_pref_clean CHECK (pref_min_cleanliness IS NULL OR pref_min_cleanliness BETWEEN 1 AND 5),
  CONSTRAINT chk_profiles_age       CHECK (pref_age_min IS NULL OR pref_age_max IS NULL OR pref_age_min <= pref_age_max),
  CONSTRAINT chk_profiles_rooms     CHECK (rooms_needed IS NULL OR rooms_needed BETWEEN 1 AND 20),
  CONSTRAINT chk_profiles_hobbies   CHECK (hobbies IS NULL OR JSON_TYPE(hobbies) = 'ARRAY'),

  -- roommate matching: candidates who are looking, in a city, within budget
  INDEX idx_profiles_match (looking_for_roommate, preferred_city, budget_max),
  -- match on shared hobbies: WHERE 'reading' MEMBER OF (hobbies)
  INDEX idx_profiles_hobbies ((CAST(hobbies AS CHAR(40) ARRAY)))
) ENGINE=InnoDB;


-- properties: housing listings posted by owners. One owner can list many
-- properties. Deleting from the UI should set listing_status = 'deleted'
-- and deleted_at (soft delete) so the listing leaves search results.

CREATE TABLE properties (
  property_id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id          BIGINT UNSIGNED NOT NULL,

  -- listing details (FR-05, FR-16)
  title             VARCHAR(150)    NOT NULL,
  description       TEXT            NULL,
  property_type     ENUM('apartment','house','condo','townhouse','studio','shared_room') NOT NULL,

  -- location (FR-04 location / latitude filter)
  address_line1     VARCHAR(200)    NOT NULL,
  address_line2     VARCHAR(200)    NULL,
  city              VARCHAR(100)    NOT NULL,
  state             CHAR(2)         NOT NULL,
  zip_code          VARCHAR(10)     NOT NULL,
  latitude          DECIMAL(9,6)    NULL,
  longitude         DECIMAL(9,6)    NULL,

  -- rent and rooms (FR-03, FR-16)
  monthly_rent      DECIMAL(10,2)   NOT NULL,
  security_deposit  DECIMAL(10,2)   NULL,
  total_rooms       TINYINT UNSIGNED NOT NULL,
  available_rooms   TINYINT UNSIGNED NOT NULL,
  bathrooms         DECIMAL(3,1)    NULL,
  furnished         BOOLEAN         NOT NULL DEFAULT FALSE,
  amenities         JSON            NULL COMMENT 'array of strings, e.g. ["wifi","parking"]',

  -- availability (FR-16, FR-19)
  available_from    DATE            NULL,
  lease_term_months TINYINT UNSIGNED NULL,
  listing_status    ENUM('draft','available','unavailable','removed_by_admin','deleted') NOT NULL DEFAULT 'draft',

  -- contact shown on the details page (Deliverable 2, 1.5.2)
  contact_phone     VARCHAR(20)     NULL,
  contact_email     VARCHAR(255)    NULL,

  created_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at        DATETIME        NULL,

  CONSTRAINT pk_properties            PRIMARY KEY (property_id),
  CONSTRAINT fk_properties_owner      FOREIGN KEY (owner_id)
                                      REFERENCES users (user_id)
                                      ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_prop_title           CHECK (CHAR_LENGTH(TRIM(title)) >= 5),
  CONSTRAINT chk_prop_rent            CHECK (monthly_rent > 0),
  CONSTRAINT chk_prop_deposit         CHECK (security_deposit IS NULL OR security_deposit >= 0),
  CONSTRAINT chk_prop_rooms           CHECK (total_rooms BETWEEN 1 AND 50),
  CONSTRAINT chk_prop_avail_rooms     CHECK (available_rooms <= total_rooms),
  CONSTRAINT chk_prop_bathrooms       CHECK (bathrooms IS NULL OR bathrooms >= 0),
  CONSTRAINT chk_prop_lat             CHECK (latitude  IS NULL OR latitude  BETWEEN -90  AND 90),
  CONSTRAINT chk_prop_lng             CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT chk_prop_zip             CHECK (zip_code REGEXP '^[0-9]{5}(-[0-9]{4})?$'),
  CONSTRAINT chk_prop_amenities       CHECK (amenities IS NULL OR JSON_TYPE(amenities) = 'ARRAY'),
  -- a listing marked available must actually have a free room
  CONSTRAINT chk_prop_available_has_room CHECK (listing_status <> 'available' OR available_rooms > 0),
  -- deleted_at is set exactly when the listing is deleted
  CONSTRAINT chk_prop_deleted         CHECK ((listing_status = 'deleted') = (deleted_at IS NOT NULL)),

  -- owner dashboard: "my listings" (FR-18)
  INDEX idx_prop_owner (owner_id, listing_status),
  -- main search: status + city + rent range (FR-03, FR-04, NFR-02)
  INDEX idx_prop_search (listing_status, city, monthly_rent),
  -- filter by move-in date (FR-02, FR-04)
  INDEX idx_prop_available_from (listing_status, available_from),
  -- filter by number of rooms (FR-04)
  INDEX idx_prop_rooms (listing_status, available_rooms),
  -- map / nearby search (FR-04 latitude)
  INDEX idx_prop_geo (latitude, longitude),
  -- filter by amenity: WHERE 'wifi' MEMBER OF (amenities)
  INDEX idx_prop_amenities ((CAST(amenities AS CHAR(40) ARRAY))),
  -- keyword search box
  FULLTEXT INDEX ftx_prop_text (title, description, address_line1, city)
) ENGINE=InnoDB;


-- Stores photos and videos associated with property listings.
CREATE TABLE IF NOT EXISTS property_media (
    media_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    property_id BIGINT UNSIGNED NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    media_type ENUM('image', 'video') NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    display_order INT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (media_id),
    INDEX idx_property_media_property_id (property_id),

    CONSTRAINT fk_property_media_property
        FOREIGN KEY (property_id)
        REFERENCES properties(property_id)
        ON DELETE CASCADE
);


-- Cross-table rule a CHECK constraint cannot express:
-- only users with role 'owner' (or 'admin') can own a property (FR-16, FR-22).

DELIMITER $$

CREATE TRIGGER trg_properties_owner_role_ins
BEFORE INSERT ON properties
FOR EACH ROW
BEGIN
  IF (SELECT role FROM users WHERE user_id = NEW.owner_id) NOT IN ('owner','admin') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only property owners can create listings';
  END IF;
END$$

CREATE TRIGGER trg_properties_owner_role_upd
BEFORE UPDATE ON properties
FOR EACH ROW
BEGIN
  IF NEW.owner_id <> OLD.owner_id
     AND (SELECT role FROM users WHERE user_id = NEW.owner_id) NOT IN ('owner','admin') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only property owners can own listings';
  END IF;
END$$

DELIMITER ;

use smartstay;
CREATE TABLE users (

  user_id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  last_name       VARCHAR(120)    NOT NULL,
  first_name      VARCHAR(120)    NOT NULL,
  email           VARCHAR(255)    NOT NULL,
  password_hash   VARCHAR(255)    NOT NULL COMMENT 'bcrypt/argon2 hash only, never the plain password',
  phone           VARCHAR(20)     NULL,
  role            ENUM('tenant','owner','admin') NOT NULL DEFAULT 'tenant',
  account_status  ENUM('active','suspended','deleted') NOT NULL DEFAULT 'active',
  email_verified  BOOLEAN         NOT NULL DEFAULT FALSE,
  last_login_at   DATETIME        NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT pk_users           PRIMARY KEY (user_id),
  CONSTRAINT uq_users_email     UNIQUE (email),
  CONSTRAINT chk_users_email    CHECK (email LIKE '%_@_%._%'),
  CONSTRAINT chk_users_name CHECK (
    CHAR_LENGTH(first_name) >= 2
    AND CHAR_LENGTH(last_name) >= 2
),
  CONSTRAINT chk_users_phone    CHECK (phone IS NULL OR phone REGEXP '^[0-9+() -]{7,20}$'),

  -- admin dashboard: list users by role and status
  INDEX idx_users_role_status (role, account_status)
) ENGINE=InnoDB;

-- profiles: personal, lifestyle, housing and roommate-preference data.
-- One-to-one with users: user_id is both the primary key and the
-- foreign key, so a user can have at most one profile.

CREATE TABLE profiles (
  user_id               BIGINT UNSIGNED NOT NULL,

  -- personal data (FR-13)
  date_of_birth         DATE            NULL,
  gender                ENUM('male','female','prefer_not_to_say') NULL,
  occupation            ENUM('student','working_professional','other') NULL,
  university            VARCHAR(150)    NULL,
  bio                   VARCHAR(1000)   NULL,
  profile_photo_url     VARCHAR(500)    NULL,

  -- housing needs: budget, preferred location, move-in (FR-02, FR-13)
  budget_min            DECIMAL(10,2)   NULL,
  budget_max            DECIMAL(10,2)   NULL,
  preferred_city        VARCHAR(100)    NULL,
  preferred_area        VARCHAR(150)    NULL COMMENT 'neighbourhood, campus or zip',
  move_in_date          DATE            NULL,
  rooms_needed          TINYINT UNSIGNED NULL,

  -- lifestyle, hobbies and schedule (FR-13, FR-15)
  cleanliness_level     TINYINT UNSIGNED NULL COMMENT '1 = relaxed .. 5 = very tidy',
  sleep_schedule        ENUM('early_bird','night_owl','flexible') NULL,
  study_work_schedule   ENUM('day','evening','night','mixed') NULL,
  smoking               ENUM('non_smoker','outside_only','smoker') NULL,
  drinking              ENUM('never','socially','regularly') NULL,
  has_pets              BOOLEAN         NULL,
  guests_frequency      ENUM('rarely','sometimes','often') NULL,
  hobbies               JSON            NULL COMMENT 'array of strings, e.g. ["reading","cooking"]',

  -- roommate preferences (FR-14); NULL / 'any' means no preference
  looking_for_roommate  BOOLEAN         NOT NULL DEFAULT FALSE,
  pref_roommate_gender  ENUM('male','female','any') NOT NULL DEFAULT 'any',
  pref_age_min          TINYINT UNSIGNED NULL,
  pref_age_max          TINYINT UNSIGNED NULL,
  pref_min_cleanliness  TINYINT UNSIGNED NULL,
  pref_smoking_ok       BOOLEAN         NULL,
  pref_pets_ok          BOOLEAN         NULL,
  pref_notes            VARCHAR(1000)   NULL,

  created_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT pk_profiles            PRIMARY KEY (user_id),
  CONSTRAINT fk_profiles_user       FOREIGN KEY (user_id)
                                    REFERENCES users (user_id)
                                    ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT chk_profiles_budget    CHECK (budget_min IS NULL OR budget_max IS NULL OR budget_min <= budget_max),
  CONSTRAINT chk_profiles_budget_pos CHECK ((budget_min IS NULL OR budget_min >= 0) AND (budget_max IS NULL OR budget_max >= 0)),
  CONSTRAINT chk_profiles_clean     CHECK (cleanliness_level IS NULL OR cleanliness_level BETWEEN 1 AND 5),
  CONSTRAINT chk_profiles_pref_clean CHECK (pref_min_cleanliness IS NULL OR pref_min_cleanliness BETWEEN 1 AND 5),
  CONSTRAINT chk_profiles_age       CHECK (pref_age_min IS NULL OR pref_age_max IS NULL OR pref_age_min <= pref_age_max),
  CONSTRAINT chk_profiles_rooms     CHECK (rooms_needed IS NULL OR rooms_needed BETWEEN 1 AND 20),
  CONSTRAINT chk_profiles_hobbies   CHECK (hobbies IS NULL OR JSON_TYPE(hobbies) = 'ARRAY'),

  -- roommate matching: candidates who are looking, in a city, within budget
  INDEX idx_profiles_match (looking_for_roommate, preferred_city, budget_max),
  -- match on shared hobbies: WHERE 'reading' MEMBER OF (hobbies)
  INDEX idx_profiles_hobbies ((CAST(hobbies AS CHAR(40) ARRAY)))
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS favorites (
    user_id BIGINT UNSIGNED NOT NULL,
    property_id BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, property_id),

    CONSTRAINT fk_favorites_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_favorites_property
        FOREIGN KEY (property_id)
        REFERENCES properties(property_id)
        ON DELETE CASCADE,

    INDEX idx_favorites_property (property_id)
) ENGINE=InnoDB;

-- properties: housing listings posted by owners. One owner can list many
-- properties. Deleting from the UI should set listing_status = 'deleted'
-- and deleted_at (soft delete) so the listing leaves search results.

CREATE TABLE properties (
  property_id       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id          BIGINT UNSIGNED NOT NULL,

  -- listing details (FR-05, FR-16)
  title             VARCHAR(150)    NOT NULL,
  description       TEXT            NULL,
  property_type     ENUM('apartment','house','condo','townhouse','studio','shared_room') NOT NULL,

  -- location (FR-04 location / latitude filter)
  address_line1     VARCHAR(200)    NOT NULL,
  address_line2     VARCHAR(200)    NULL,
  city              VARCHAR(100)    NOT NULL,
  state             CHAR(2)         NOT NULL,
  zip_code          VARCHAR(10)     NOT NULL,
  latitude          DECIMAL(9,6)    NULL,
  longitude         DECIMAL(9,6)    NULL,

  -- rent and rooms (FR-03, FR-16)
  monthly_rent      DECIMAL(10,2)   NOT NULL,
  security_deposit  DECIMAL(10,2)   NULL,
  total_rooms       TINYINT UNSIGNED NOT NULL,
  available_rooms   TINYINT UNSIGNED NOT NULL,
  bathrooms         DECIMAL(3,1)    NULL,
  furnished         BOOLEAN         NOT NULL DEFAULT FALSE,
  amenities         JSON            NULL COMMENT 'array of strings, e.g. ["wifi","parking"]',

  -- availability (FR-16, FR-19)
  available_from    DATE            NULL,
  lease_term_months TINYINT UNSIGNED NULL,
  listing_status    ENUM('draft','available','unavailable','removed_by_admin','deleted') NOT NULL DEFAULT 'draft',

  -- contact shown on the details page (Deliverable 2, 1.5.2)
  contact_phone     VARCHAR(20)     NULL,
  contact_email     VARCHAR(255)    NULL,

  created_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at        DATETIME        NULL,

  CONSTRAINT pk_properties            PRIMARY KEY (property_id),
  CONSTRAINT fk_properties_owner      FOREIGN KEY (owner_id)
                                      REFERENCES users (user_id)
                                      ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT chk_prop_title           CHECK (CHAR_LENGTH(TRIM(title)) >= 5),
  CONSTRAINT chk_prop_rent            CHECK (monthly_rent > 0),
  CONSTRAINT chk_prop_deposit         CHECK (security_deposit IS NULL OR security_deposit >= 0),
  CONSTRAINT chk_prop_rooms           CHECK (total_rooms BETWEEN 1 AND 50),
  CONSTRAINT chk_prop_avail_rooms     CHECK (available_rooms <= total_rooms),
  CONSTRAINT chk_prop_bathrooms       CHECK (bathrooms IS NULL OR bathrooms >= 0),
  CONSTRAINT chk_prop_lat             CHECK (latitude  IS NULL OR latitude  BETWEEN -90  AND 90),
  CONSTRAINT chk_prop_lng             CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT chk_prop_zip             CHECK (zip_code REGEXP '^[0-9]{5}(-[0-9]{4})?$'),
  CONSTRAINT chk_prop_amenities       CHECK (amenities IS NULL OR JSON_TYPE(amenities) = 'ARRAY'),
  -- a listing marked available must actually have a free room
  CONSTRAINT chk_prop_available_has_room CHECK (listing_status <> 'available' OR available_rooms > 0),
  -- deleted_at is set exactly when the listing is deleted
  CONSTRAINT chk_prop_deleted         CHECK ((listing_status = 'deleted') = (deleted_at IS NOT NULL)),

  -- owner dashboard: "my listings" (FR-18)
  INDEX idx_prop_owner (owner_id, listing_status),
  -- main search: status + city + rent range (FR-03, FR-04, NFR-02)
  INDEX idx_prop_search (listing_status, city, monthly_rent),
  -- filter by move-in date (FR-02, FR-04)
  INDEX idx_prop_available_from (listing_status, available_from),
  -- filter by number of rooms (FR-04)
  INDEX idx_prop_rooms (listing_status, available_rooms),
  -- map / nearby search (FR-04 latitude)
  INDEX idx_prop_geo (latitude, longitude),
  -- filter by amenity: WHERE 'wifi' MEMBER OF (amenities)
  INDEX idx_prop_amenities ((CAST(amenities AS CHAR(40) ARRAY))),
  -- keyword search box
  FULLTEXT INDEX ftx_prop_text (title, description, address_line1, city)
) ENGINE=InnoDB;


-- Stores photos and videos associated with property listings.
CREATE TABLE IF NOT EXISTS property_media (
    media_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    property_id BIGINT UNSIGNED NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    media_type ENUM('image', 'video') NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    display_order INT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (media_id),
    INDEX idx_property_media_property_id (property_id),

    CONSTRAINT fk_property_media_property
        FOREIGN KEY (property_id)
        REFERENCES properties(property_id)
        ON DELETE CASCADE
);


-- Cross-table rule a CHECK constraint cannot express:
-- only users with role 'owner' (or 'admin') can own a property (FR-16, FR-22).

DELIMITER $$

CREATE TRIGGER trg_properties_owner_role_ins
BEFORE INSERT ON properties
FOR EACH ROW
BEGIN
  IF (SELECT role FROM users WHERE user_id = NEW.owner_id) NOT IN ('owner','admin') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only property owners can create listings';
  END IF;
END$$

CREATE TRIGGER trg_properties_owner_role_upd
BEFORE UPDATE ON properties
FOR EACH ROW
BEGIN
  IF NEW.owner_id <> OLD.owner_id
     AND (SELECT role FROM users WHERE user_id = NEW.owner_id) NOT IN ('owner','admin') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only property owners can own listings';
  END IF;
END$$

DELIMITER ;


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


-- admin

CREATE TABLE IF NOT EXISTS issue_reports (
  report_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  category ENUM('listing','account','platform') NOT NULL,
  property_id BIGINT UNSIGNED NULL,
  target_user_id BIGINT UNSIGNED NULL,
  subject VARCHAR(150) NOT NULL,
  description VARCHAR(2000) NOT NULL,
  status ENUM('open','investigating','resolved','dismissed') NOT NULL DEFAULT 'open',
  resolution VARCHAR(2000) NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id) REFERENCES users(user_id),
  CONSTRAINT fk_reports_property FOREIGN KEY (property_id) REFERENCES properties(property_id),
  CONSTRAINT fk_reports_target FOREIGN KEY (target_user_id) REFERENCES users(user_id),
  CONSTRAINT fk_reports_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(user_id),
  CONSTRAINT chk_report_target CHECK (
    (category = 'listing' AND property_id IS NOT NULL AND target_user_id IS NULL) OR
    (category = 'account' AND property_id IS NULL AND target_user_id IS NOT NULL) OR
    (category = 'platform' AND property_id IS NULL AND target_user_id IS NULL)
  ),
  INDEX idx_reports_status (status, report_id),
  INDEX idx_reports_reporter (reporter_id, report_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_audit_log (
  audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT UNSIGNED NOT NULL,
  action ENUM('user_status','listing_status','report_status') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  previous_status VARCHAR(30) NOT NULL,
  new_status VARCHAR(30) NOT NULL,
  reason VARCHAR(2000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(user_id),
  INDEX idx_audit_created (created_at, audit_id),
  INDEX idx_audit_target (action, target_id)
) ENGINE=InnoDB;