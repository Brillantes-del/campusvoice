const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') || '';
const isLocalHost = typeof window !== 'undefined'
  && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const API_BASE_URL = configuredApiBase || (isLocalHost ? '' : 'https://campusvoice-api.vercel.app');

async function apiRequest(path, { method = 'GET', body, accessToken } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error('CampusVoice could not reach the server. Please try again in a moment.');
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.message || 'The request could not be completed.');
    error.code = result?.error;
    error.status = response.status;
    throw error;
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('The server returned an unexpected response. Please try again.');
  }
  return result;
}

export async function submitFeedback(feedback) {
  return apiRequest('/api/feedback', { method: 'POST', body: feedback });
}

export async function getCategories() {
  return apiRequest('/api/categories');
}

export async function getFeedback(accessToken, filters = {}) {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  if (filters.status) params.set('status', filters.status);
  if (filters.categoryId) params.set('category_id', filters.categoryId);
  if (typeof filters.archived === 'boolean') params.set('archived', String(filters.archived));
  const query = params.toString();
  return apiRequest(`/api/feedback${query ? `?${query}` : ''}`, { accessToken });
}

export async function updateFeedbackStatus(accessToken, feedbackId, update) {
  return apiRequest(`/api/feedback/${feedbackId}/status`, {
    method: 'PATCH',
    accessToken,
    body: update,
  });
}

export async function getTrackedFeedback(referenceCode) {
  return apiRequest(`/api/feedback/track/${encodeURIComponent(referenceCode)}`);
}
