// Demo data stays in this browser. API mode does not use this file for storage.
import { filterProperties } from '../utils/validation';
export const DEMO_OWNER = {
  id: 'demo-owner',
  name: 'Alex Morgan',
  email: 'owner@example.test',
  role: 'OWNER',
};
const seeds = [
  {
    id: 'oak',
    ownerId: 'demo-owner',
    title: 'Modern 2B Apartment Near UNT',
    location: 'Denton, TX',
    rent: 850,
    rooms: 2,
    availableRooms: 1,
    amenities: ['Wi-Fi', 'Laundry', 'Parking'],
    media: [
      {
        id: 'oak-image',
        url: '/images/living.jpg',
        type: 'image/jpeg',
        name: 'Sample living room',
      },
    ],
  },
  {
    id: 'courtyard',
    ownerId: 'demo-owner',
    title: 'Private Room in Shared House',
    location: 'Denton, TX',
    rent: 1120,
    rooms: 2,
    availableRooms: 2,
    amenities: ['Air conditioning', 'Pet friendly', 'Parking'],
    media: [
      {
        id: 'court-image',
        url: '/images/bedroom.jpg',
        type: 'image/jpeg',
        name: 'Sample bedroom',
      },
    ],
  },
  {
    id: 'studio',
    ownerId: 'demo-owner',
    title: 'Studio Apartment',
    location: 'Dallas, TX',
    rent: 975,
    rooms: 1,
    availableRooms: 1,
    amenities: ['Furnished', 'Wi-Fi', 'Laundry'],
    media: [
      {
        id: 'studio-image',
        url: '/images/apartment.jpg',
        type: 'image/jpeg',
        name: 'Sample apartment interior',
      },
    ],
  },
  {
    id: 'garden',
    ownerId: 'demo-other',
    title: 'Spacious 3B House',
    location: 'Frisco, TX',
    rent: 1350,
    rooms: 3,
    availableRooms: 1,
    amenities: ['Parking', 'Pet friendly'],
    media: [
      {
        id: 'garden-image',
        url: '/images/living.jpg',
        type: 'image/jpeg',
        name: 'Sample house interior',
      },
    ],
  },
].map((p) => ({
  ...p,
  propertyType: p.id === 'courtyard' ? 'Room' : p.id === 'garden' ? 'House' : 'Apartment',
  bathrooms: p.rooms,
  area: p.rooms * 550,
  availability: p.id === 'studio' ? 'UNAVAILABLE' : 'AVAILABLE',
  description:
    'Sample listing for the SmartStay demo. The room has shared living space and nearby amenities.',
  createdAt: '2026-10-07T12:00:00Z',
}));
let connection;
function db() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('smartstay-pj-simple-demo', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('data');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(new Error('Browser storage is unavailable. Enable site storage to use demo mode.'));
    });
  return connection;
}
async function read(key) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const request = database.transaction('data').objectStore('data').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function save(key, value) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('data', 'readwrite');
    tx.objectStore('data').put(value, key);
    tx.oncomplete = () => resolve(value);
    tx.onabort = tx.onerror = () =>
      reject(new Error('Could not save to browser storage. Free some storage and try again.'));
  });
}
async function listings() {
  const data = await read('properties');
  return data || save('properties', seeds);
}
function owned(property, user) {
  if (!user || user.role !== 'OWNER' || property?.ownerId !== user.id)
    throw new Error('Only the owner of this listing can change it.');
}
export const demo = {
  async list(filters) {
    return filterProperties(await listings(), filters);
  },
  async mine(user) {
    if (!user) throw new Error('Sign in to view your listings.');
    return (await listings()).filter((p) => p.ownerId === user.id);
  },
  async get(id) {
    const p = (await listings()).find((p) => p.id === id);
    if (!p) throw new Error('This listing could not be found. It may have been removed.');
    return p;
  },
  async create(data, user) {
    if (user?.role !== 'OWNER') throw new Error('An owner account is required.');
    const all = await listings();
    const p = {
      ...data,
      id: crypto.randomUUID(),
      ownerId: user.id,
      createdAt: new Date().toISOString(),
    };
    await save('properties', [p, ...all]);
    return p;
  },
  async update(id, data, user) {
    const all = await listings();
    owned(
      all.find((p) => p.id === id),
      user,
    );
    const p = { ...all.find((p) => p.id === id), ...data, id, ownerId: user.id };
    await save(
      'properties',
      all.map((item) => (item.id === id ? p : item)),
    );
    return p;
  },
  async remove(id, user) {
    const all = await listings();
    owned(
      all.find((p) => p.id === id),
      user,
    );
    await save(
      'properties',
      all.filter((p) => p.id !== id),
    );
  },
  async profile(user) {
    return (
      (await read('profile-' + user.id)) || {
        ...user,
        phone: '',
        budget: '',
        preferredLocation: '',
        bio: '',
      }
    );
  },
  async saveProfile(data, user) {
    return save('profile-' + user.id, { ...data, id: user.id, email: user.email });
  },
  async upload(files) {
    return Promise.all(
      files.map(
        (file) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({
                id: crypto.randomUUID(),
                name: file.name,
                type: file.type,
                url: reader.result,
              });
            reader.onerror = () =>
              reject(new Error('Could not read this file. Please select it again.'));
            reader.readAsDataURL(file);
          }),
      ),
    );
  },
};
