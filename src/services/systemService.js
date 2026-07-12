import { apiPatch, apiPost } from './httpClient';

export async function createUserAccount(payload, currentUser) {
  const response = await apiPost('/users', { payload, currentUser });
  return response.user;
}

export async function updateUserAccount(userId, changes, currentUser) {
  const response = await apiPatch(`/users/${userId}`, { changes, currentUser });
  return response.user;
}

export async function saveContentCatalog(content) {
  const response = await apiPatch('/content', { content });
  return response.content;
}

export async function saveSystemSettings(settings) {
  const response = await apiPatch('/settings', { settings });
  return response.settings;
}
