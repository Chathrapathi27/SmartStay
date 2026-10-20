const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const c = require("../controllers/availabilityController");

// Fixed paths first
router.get("/availability/search", c.searchAvailable);
router.get("/availability/my", authenticateToken, authorizeRoles("owner", "admin"), c.getMyListingsAvailability);

// Per property
router.get("/properties/:propertyId/availability", c.getPropertyAvailability);
router.put("/properties/:propertyId/availability", authenticateToken, authorizeRoles("owner", "admin"), c.updateAvailability);

module.exports = router;
