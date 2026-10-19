export const PROPERTY_TYPES = ['Apartment', 'House', 'Room', 'Shared Housing'];
export const AMENITIES = [
  'Wi-Fi',
  'Parking',
  'Laundry',
  'Furnished',
  'Kitchen',
  'Gym',
  'Other',
  'Air conditioning',
];
export const EMPTY_PROPERTY = {
  propertyType: 'Apartment',
  bathrooms: '',
  area: '',
  title: '',
  description: '',
  location: '',
  rent: '',
  rooms: '',
  availableRooms: '',
  availability: 'AVAILABLE',
  amenities: [],
  media: [],
};
export function validateProperty(value) {
  const errors = {};
  for (const key of ['title', 'description', 'location'])
    if (!String(value[key] || '').trim()) errors[key] = 'This field is required.';
  if (value.title?.length > 100) errors.title = 'Use 100 characters or fewer.';
  if (value.description?.length > 3000) errors.description = 'Use 3,000 characters or fewer.';
  if (value.rent === '' || !Number.isFinite(Number(value.rent)) || Number(value.rent) <= 0)
    errors.rent = 'Enter a monthly rent greater than zero.';
  if (!Number.isInteger(Number(value.rooms)) || Number(value.rooms) < 1)
    errors.rooms = 'Enter at least one whole room.';
  if (
    value.availableRooms === '' ||
    !Number.isInteger(Number(value.availableRooms)) ||
    Number(value.availableRooms) < 0 ||
    Number(value.availableRooms) > Number(value.rooms)
  )
    errors.availableRooms = 'Available rooms must be between zero and total rooms.';
  if (!['AVAILABLE', 'UNAVAILABLE'].includes(value.availability))
    errors.availability = 'Choose a valid status.';
  if (value.availability === 'AVAILABLE' && Number(value.availableRooms) < 1)
    errors.availableRooms = 'An available listing needs at least one available room.';
  if (value.propertyType && !PROPERTY_TYPES.includes(value.propertyType))
    errors.propertyType = 'Select a valid property type.';
  for (const key of ['bathrooms', 'area'])
    if (
      value[key] !== '' &&
      value[key] != null &&
      (!Number.isFinite(Number(value[key])) || Number(value[key]) < 0)
    )
      errors[key] = 'Enter zero or a positive number.';
  return errors;
}
export function validateFilters(filters) {
  const { minRent, maxRent } = filters;
  if (
    [minRent, maxRent].some(
      (v) => v !== '' && v != null && (!Number.isFinite(Number(v)) || Number(v) < 0),
    )
  )
    return 'Rent filters must be zero or greater.';
  if (
    minRent !== '' &&
    maxRent !== '' &&
    minRent != null &&
    maxRent != null &&
    Number(minRent) > Number(maxRent)
  )
    return 'Minimum rent cannot exceed maximum rent.';
  return '';
}
export function filterProperties(items, f = {}) {
  const types = (f.propertyType || '').split(',').filter(Boolean);
  const beds = (f.bedrooms || '').split(',').filter(Boolean);
  const result = items.filter(
    (p) =>
      (!f.location || p.location.toLowerCase().includes(f.location.trim().toLowerCase())) &&
      (f.minRent === '' || f.minRent == null || p.rent >= Number(f.minRent)) &&
      (f.maxRent === '' || f.maxRent == null || p.rent <= Number(f.maxRent)) &&
      (!f.availability || p.availability === f.availability) &&
      (!types.length || types.includes(p.propertyType)) &&
      (!beds.length || beds.some((n) => (n === '4+' ? p.rooms >= 4 : p.rooms === Number(n)))),
  );
  return result.sort((a, b) =>
    f.sort === 'rent-low'
      ? a.rent - b.rent
      : f.sort === 'rent-high'
        ? b.rent - a.rent
        : Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0),
  );
}
export const money = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
export function validateMedia(files, existingCount = 0) {
  if (files.length + existingCount > 8) return 'Use up to 8 photos and videos per listing.';
  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(file.type))
      return 'Choose JPG, PNG, WebP, MP4, or WebM files.';
    if (file.size > (file.type.startsWith('video/') ? 25 : 5) * 1024 * 1024)
      return 'Images must be 5 MB or smaller; videos must be 25 MB or smaller.';
  }
  return '';
}
