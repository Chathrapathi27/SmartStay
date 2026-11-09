const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/authMiddleware");
const c = require("../controllers/profileController");

router.get(
  "/roommates",
  authenticateToken,
  require("../controllers/roommateController").listRoommates,
);

router.get(
  "/roommates/matches",
  authenticateToken,
  require("../controllers/roommateController").getRoommateMatches,
);

router.get("/me", authenticateToken, c.getMyProfile);
router.put("/me", authenticateToken, c.updateMyProfile);
router.delete("/me", authenticateToken, c.deleteMyProfile);
router.put("/change-password", authenticateToken, c.changePassword);
router.get("/:id", c.getProfileById); // keep last so "me" isn't treated as an id

module.exports = router;
