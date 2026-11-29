
export const PROPERTY_TYPES = [
  'Apartment',
  'House',
  'Condo',
  'Townhouse',
  'Studio',
  'Shared House',
];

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
  title: '',
  description: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  zipCode: '',
  rent: '',
  securityDeposit: '',
  rooms: '',
  availableRooms: '',
  bathrooms: '',
  furnished: false,
  availability: 'AVAILABLE',
  amenities: [],
  availableFrom: '',
  leaseTermMonths: '',
  media: [],
};


export function validateProperty(value) {
  const errors = {};

  // Required text fields
  for (const key of ['title', 'addressLine1', 'city', 'state', 'zipCode']) {
    if (!String(value[key] || '').trim()) {
      errors[key] = 'This field is required.';
    }
  }

  // Title and description
  if (value.title?.trim().length < 5) {
    errors.title = 'Use at least 5 characters.';
  }
  if (value.title?.length > 150) {
    errors.title = 'Use 150 characters or fewer.';
  }
  if (value.description?.length > 65535) {
    errors.description = 'Description is too long.';
  }

  // Address validation
  if (value.addressLine1?.length > 200) {
    errors.addressLine1 = 'Use 200 characters or fewer.';
  }
  if (value.addressLine2?.length > 200) {
    errors.addressLine2 = 'Use 200 characters or fewer.';
  }
  if (value.city?.length > 100) {
    errors.city = 'Use 100 characters or fewer.';
  }
  if (value.state?.trim() && !/^[A-Za-z]{2}$/.test(value.state.trim())) {
    errors.state = 'Enter a two-letter state code, such as TX.';
  }
  if (value.zipCode?.trim() && !/^\d{5}(-\d{4})?$/.test(value.zipCode.trim())) {
    errors.zipCode = 'Enter a valid US ZIP code.';
  }

  // Rent
  if (
    value.rent === '' ||
    !Number.isFinite(Number(value.rent)) ||
    Number(value.rent) <= 0 ||
    Number(value.rent) > 99999999.99
  ) {
    errors.rent = 'Enter a valid monthly rent greater than zero.';
  }

  // Security deposit
  if (
    value.securityDeposit !== '' &&
    value.securityDeposit != null &&
    (!Number.isFinite(Number(value.securityDeposit)) ||
      Number(value.securityDeposit) < 0 ||
      Number(value.securityDeposit) > 99999999.99)
  ) {
    errors.securityDeposit = 'Enter a valid non-negative deposit.';
  }

  // Rooms
  if (
    !Number.isInteger(Number(value.rooms)) ||
    Number(value.rooms) < 1 ||
    Number(value.rooms) > 50
  ) {
    errors.rooms = 'Enter between 1 and 50 total rooms.';
  }

  if (
    value.availableRooms === '' ||
    !Number.isInteger(Number(value.availableRooms)) ||
    Number(value.availableRooms) < 0 ||
    Number(value.availableRooms) > Number(value.rooms)
  ) {
    errors.availableRooms = 'Available rooms must be between zero and total rooms.';
  }

  if (
    !['AVAILABLE', 'UNAVAILABLE', 'DRAFT'].includes(value.availability)
  ) {
    errors.availability = 'Choose a valid status.';
  }

  if (
    value.availability === 'AVAILABLE' &&
    Number(value.availableRooms) < 1
  ) {
    errors.availableRooms = 'An available listing needs at least one available room.';
  }

  // Property type
  if (!PROPERTY_TYPES.includes(value.propertyType)) {
    errors.propertyType = 'Select a valid property type.';
  }

  // Bathrooms
  if (
    value.bathrooms !== '' &&
    value.bathrooms != null &&
    (!Number.isFinite(Number(value.bathrooms)) ||
      Number(value.bathrooms) < 0 ||
      Number(value.bathrooms) > 99.9 ||
      !/^\d+(\.\d)?$/.test(String(value.bathrooms)))
  ) {
    errors.bathrooms = 'Enter a valid bathroom count with at most one decimal place.';
  }

  // Furnished
  if (typeof value.furnished !== 'boolean') {
    errors.furnished = 'Choose whether the property is furnished.';
  }

  // Amenities
  if (
    !Array.isArray(value.amenities) ||
    value.amenities.length > 20 ||
    value.amenities.some(
      (amenity) =>
        typeof amenity !== 'string' ||
        amenity.length > 60 ||
        !AMENITIES.includes(amenity)
    )
  ) {
    errors.amenities = 'Choose valid amenities.';
  }

  // Available date
  if (
    value.availableFrom &&
    !/^\d{4}-\d{2}-\d{2}$/.test(value.availableFrom)
  ) {
    errors.availableFrom = 'Enter a valid availability date.';
  }

  // Lease term
  if (
    value.leaseTermMonths !== '' &&
    value.leaseTermMonths != null &&
    (!Number.isInteger(Number(value.leaseTermMonths)) ||
      Number(value.leaseTermMonths) < 1 ||
      Number(value.leaseTermMonths) > 255)
  ) {
    errors.leaseTermMonths = 'Enter a lease term between 1 and 255 months.';
  }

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
