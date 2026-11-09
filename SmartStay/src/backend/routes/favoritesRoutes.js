const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const c = require("../controllers/favoritesController");

router.use(authenticateToken, authorizeRoles("tenant"));

router.get("/", c.getFavorites);
router.get("/ids", c.getFavoriteIds);
router.post("/:propertyId", c.addFavorite);
router.delete("/:propertyId", c.removeFavorite);

module.exports = router;
