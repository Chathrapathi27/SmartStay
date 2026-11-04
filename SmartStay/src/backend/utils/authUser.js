exports.getUserId = (req) => {
  const id = Number(req.user?.userId);

  return Number.isInteger(id) && id > 0 ? id : null;
};

exports.getUserRole = (req) => {
  const role = req.user?.role;

  return typeof role === "string" ? role.toLowerCase() : null;
};
