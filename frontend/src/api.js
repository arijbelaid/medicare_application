// Client de l'Authentication Service (microservice 1)
async function http(path, { method = 'GET', body, form, blob } = {}) {
  const token = localStorage.getItem('mc_token');
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body ? { 'Content-Type': 'application/json' } : {}) // multipart : le navigateur fixe l'en-tête
  };
  const res = await fetch(path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  if (res.status === 401 && token && !path.endsWith('/login')) {
    localStorage.removeItem('mc_token'); localStorage.removeItem('mc_user');
    window.location.assign('/login');
  }
  if (res.ok && blob) return res.blob();
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Une erreur est survenue (code ${res.status}). Réessayez.`);
  return data;
}

export const api = {
  req: http,
  login: (body) => http('/api/auth/login', { method: 'POST', body }),
  register: (data) => http('/api/auth/register', data instanceof FormData ? { method: 'POST', form: data } : { method: 'POST', body: data }),
  logout: () => http('/api/auth/logout', { method: 'POST' }),
  me: () => http('/api/auth/me'),
  forgot: (body) => http('/api/auth/forgot-password', { method: 'POST', body }),
  reset: (body) => http('/api/auth/reset-password', { method: 'POST', body }),
  // microservice 2 (user-service)
  users: () => http('/api/users'),
  updateUser: (id, body) => http(`/api/users/${id}`, { method: 'PATCH', body }),
  deleteUser: (id) => http(`/api/users/${id}`, { method: 'DELETE' }),
  diploma: (id) => http(`/api/users/${id}/diploma`, { blob: true }),
  editUser: (id, body) => http(`/api/users/${id}/profile`, { method: 'PUT', body }),
  patients: () => http('/api/users/patients'),
  addPatient: (body) => http('/api/users/patients', { method: 'POST', body }),
  editPatient: (id, body) => http(`/api/users/patients/${id}`, { method: 'PUT', body }),
  deletePatient: (id) => http(`/api/users/patients/${id}`, { method: 'DELETE' }),
  saveProfile: (body) => http('/api/users/me', { method: 'PUT', body }),
  deleteMe: () => http('/api/users/me', { method: 'DELETE' }),
  // microservice 3 (appointment-service)
  searchDoctors: (query) => http(`/api/appointments/doctors?${new URLSearchParams(query)}`),
  doctorSlots: (id) => http(`/api/appointments/doctors/${id}/slots`),
  mySlots: () => http('/api/appointments/slots'),
  addSlots: (body) => http('/api/appointments/slots', { method: 'POST', body }),
  deleteSlot: (id) => http(`/api/appointments/slots/${id}`, { method: 'DELETE' }),
  appointments: () => http('/api/appointments'),
  book: (body) => http('/api/appointments', { method: 'POST', body }),
  changeAppointment: (id, action) => http(`/api/appointments/${id}`, { method: 'PATCH', body: { action } })
};
