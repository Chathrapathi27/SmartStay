const express = require("express");
const router = express.Router();

const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const availabilityController = require("../controllers/availabilityController");

// Public availability endpoints
router.get("/availability/search", availabilityController.searchAvailable);

router.get(
  "/properties/:propertyId/availability",
  availabilityController.getPropertyAvailability,
);

// Authenticated owner/admin endpoints
router.get(
  "/availability/my",
  authenticateToken,
  authorizeRoles("owner", "admin"),
  availabilityController.getMyListingsAvailability,
);

router.put(
  "/properties/:propertyId/availability",
  authenticateToken,
  authorizeRoles("owner", "admin"),
  availabilityController.updateAvailability,
);

module.exports = router;
