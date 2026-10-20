const express = require("express");
const { authenticateToken } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  createPropertyController,
  searchProperties,
} = require("../controllers/propertyController");
function createPropertyRouter(repository) {
  const router = express.Router();
  const controller = createPropertyController(repository);
  const owner = [authenticateToken, authorizeRoles("owner")];
  router.get(
    "/",
    (req, res, next) => {
      if (req.query.mine === undefined) return next();
      if (req.query.mine !== "true")
        return res
          .status(400)
          .json({
            success: false,
            message: "mine must be true when supplied.",
          });
      authenticateToken(req, res, () =>
        authorizeRoles("owner")(req, res, next),
      );
    },
    controller.list,
  );
  router.post("/", ...owner, controller.create);
  router.get("/search", searchProperties);
  router.get("/:id", controller.get);
  router.put("/:id", ...owner, controller.update);
  router.delete("/:id", ...owner, controller.remove);
  return router;
}
module.exports = createPropertyRouter();
module.exports.createPropertyRouter = createPropertyRouter;
