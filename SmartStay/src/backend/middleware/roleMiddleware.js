
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    // Confirm that authentication middleware ran first
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication is required",
      });
    }

    // Check whether the user's role is permitted
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource",
      });
    }

    // The role is allowed; continue to the endpoint
    return next();
  };
}

module.exports = { authorizeRoles };
