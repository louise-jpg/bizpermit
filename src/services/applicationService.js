import { apiGet, apiPatch, apiPost } from './httpClient';

export async function bootstrapAppData() {
  const response = await apiGet('/bootstrap');
  return { ...response, mode: 'api' };
}

export async function submitApplication(payload, currentUser) {
  const response = await apiPost('/applications', { payload, currentUser });
  return response.application;
}

export async function updateApplicationStatus(applicationId, changes, currentUser) {
  const response = await apiPatch(`/applications/${applicationId}`, {
    changes,
    currentUser,
  });
  return response.application;
}

export async function restoreSeedData() {
  const response = await apiPost('/reset', {});
  return { ...response, mode: 'api' };
}
