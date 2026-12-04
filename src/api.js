const userKey = 'queuesmart_user';
const tokenKey = 'queuesmart_token';

export async function apiRequest(path, options = {}) {
  let response;
  const token = getAuthToken();

  try {
    response = await fetch(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Could not reach the server. Is the backend running?');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong.');
  }

  return data;
}

export function getCurrentUser() {
  const saved = localStorage.getItem(userKey);
  return saved ? JSON.parse(saved) : null;
}

export function setCurrentUser(user) {
  localStorage.setItem(userKey, JSON.stringify(user));
}

export function clearCurrentUser() {
  localStorage.removeItem(userKey);
  localStorage.removeItem(tokenKey);
}

export function setAuthToken(token) {
  localStorage.setItem(tokenKey, token);
}

export function getAuthToken() {
  return localStorage.getItem(tokenKey);
}