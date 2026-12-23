export const TOKEN_KEY = 'tw_token';
export const USER_KEY = 'tw_user';

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, options = {}) {
  const {
    body,
    headers: customHeaders = {},
    skipAuthRedirect = false,
    ...rest
  } = options;
  const token = localStorage.getItem(TOKEN_KEY);

  const headers = { ...customHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let preparedBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    if (typeof body !== 'string') {
      preparedBody = JSON.stringify(body);
    }
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const response = await fetch(path, {
    ...rest,
    headers,
    body: preparedBody,
  });

  if (response.status === 401) {
    clearStoredAuth();
    window.dispatchEvent(new CustomEvent('tw:unauthorized'));
    const currentPath = window.location.pathname;
    if (!skipAuthRedirect && currentPath !== '/login' && currentPath !== '/register') {
      window.location.assign('/login');
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : null;

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) =>
    apiRequest(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) =>
    apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
