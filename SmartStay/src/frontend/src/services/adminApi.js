import { IS_DEMO, request, http } from './api';

function call(path, token, options = {}) {
  if (IS_DEMO) return Promise.reject(new Error('Administration and reports require API mode and a running database.'));
  return request(path, { token, ...options });
}
function query(filters = {}) {
  return new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '' && value != null)).toString();
}
export const adminApi = {
  overview: token => call('/admin/overview', token),
  list: (section, filters, token) => call(`/admin/${section}?${query(filters)}`, token),
  detail: (section, id, token) => call(`/admin/${section}/${encodeURIComponent(id)}`, token),
  update: (section, id, body, token) => call(`/admin/${section}/${encodeURIComponent(id)}/status`, token, { method: 'PATCH', body }),
  media: async (propertyId, mediaId, token) => {
    const response = await http.get(`/admin/listings/${encodeURIComponent(propertyId)}/media/${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${token}` }, responseType: 'blob',
    });
    return URL.createObjectURL(response.data);
  },
};
export const reportApi = {
  create: (body, token) => call('/reports', token, { method: 'POST', body }),
  mine: (page, token) => call(`/reports/mine?page=${page}`, token),
};
