// The team's authenticateToken sets req.user = { userId, role }.
// userId comes from the JWT "sub" claim, which is a STRING, so convert it to a number
// before comparing with database ids (owner_id, user_id).
exports.getUserId = (req) => {
  const id = Number(req.user && req.user.userId);
  return Number.isInteger(id) && id > 0 ? id : null;
};

exports.getUserRole = (req) => (req.user && req.user.role) || null;
