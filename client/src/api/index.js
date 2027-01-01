// Every request the screens can make, by area. Paths are relative to /api.
import { ask, change, get } from './transport.js';

export const auth = {
  me: () => get('/auth/me'),
  login: (email, password) => change('POST', '/auth/login', { email, password }),
  logout: (reason) => change('POST', '/auth/logout', { reason }),
  forgot: (email) => ask('POST', '/auth/forgot', { email }),
  changePassword: (body) => change('POST', '/auth/change-password', body),
};

export const lookups = () => get('/lookups');
export const people = (kind) => get('/people', { kind });
export const notifications = () => get('/notifications');

export const records = {
  list: (params) => get('/records', params),
  get: (id) => get(`/records/${id}`),
  create: (body) => change('POST', '/records', body),
  update: (id, body) => change('PUT', `/records/${id}`, body), // body.version = the version that was opened
  archive: (id) => change('POST', `/records/${id}/archive`),
  setAgenda: (id, override) => change('PUT', `/records/${id}/agenda`, { override }),
  letter: (id) => get(`/records/${id}/letter`),
};

export const dashboard = (params) => get('/dashboard', params);
export const mySubmissions = (params) => get('/my-submissions', params);
export const repository = (params) => get('/repository', params);

export const reports = {
  get: (id, params) => get(`/reports/${id}`, params),
  custom: (body) => ask('POST', '/reports/custom', body),
};
// { kind, format, ...filters } → { title, filters, head, rows, totals }. The server writes the audit entry.
export const exportData = (body) => ask('POST', '/exports', body);

export const masters = {
  list: (entity, params) => get(`/masters/${entity}`, params),
  create: (entity, body) => change('POST', `/masters/${entity}`, body),
  update: (entity, id, body) => change('PUT', `/masters/${entity}/${encodeURIComponent(id)}`, body),
  archive: (entity, id) => change('POST', `/masters/${entity}/${encodeURIComponent(id)}/archive`),
};

export const courses = {
  list: () => get('/courses'),
  linked: (id) => get(`/courses/${id}/linked`),
  preview: (id, body) => ask('POST', `/courses/${id}/reassign/preview`, body),
  confirm: (id, body) => change('POST', `/courses/${id}/reassign/confirm`, body),
};

export const users = {
  list: (params) => get('/users', params),
  create: (body) => change('POST', '/users', body),
  update: (id, body) => change('PUT', `/users/${id}`, body),
  resetPassword: (id) => change('POST', `/users/${id}/reset-password`),
};
export const delegations = {
  list: () => get('/delegations'),
  create: (body) => change('POST', '/delegations', body),
  revoke: (id) => change('POST', `/delegations/${id}/revoke`),
};
export const emails = {
  list: (params) => get('/emails', params),
  get: (id) => get(`/emails/${id}`),
  resend: (id) => change('POST', `/emails/${id}/resend`),
};
export const keywords = {
  list: () => get('/keywords'),
  merge: (from, to) => change('POST', '/keywords/merge', { from, to }),
  archive: (name) => change('POST', '/keywords/archive', { name }),
};
// Archived items can be restored for 30 days, then the server deletes them.
export const archive = {
  list: (params) => get('/archive', params),
  restore: (id) => change('POST', `/archive/${id}/restore`),
};
export const audit = (params) => get('/audit', params);
export const settings = {
  get: () => get('/settings'),
  save: (body) => change('PUT', '/settings', body),
};
export const imports = {
  preview: (kind, file) => { const f = new FormData(); f.append('kind', kind); f.append('file', file); return ask('POST', '/imports/preview', f); },
  confirm: (id, body) => change('POST', `/imports/${id}/confirm`, body),
};
