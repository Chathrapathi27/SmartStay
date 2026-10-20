// TODO: connect MySQL after the address and media fields are agreed.
// See the integration notes. Do not use demo data here.
function pending() {
  const error = new Error(
    "Property storage is not connected yet. The property adapter and UI-to-schema field mapping are pending.",
  );
  error.status = 503;
  error.code = "PROPERTY_STORAGE_PENDING";
  throw error;
}
module.exports = {
  list: async () => pending(),
  findById: async () => pending(),
  create: async () => pending(),
  updateOwned: async () => pending(),
  deleteOwned: async () => pending(),
};
