const API_BASE_URL =
  import.meta.env.DEV
    ? "http://localhost:3000"
    : import.meta.env.VITE_API_URL;

export { API_BASE_URL };

export const apiCall = async (
  endpoint: string,
  options: RequestInit = {}
) => {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');

  return fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });
};