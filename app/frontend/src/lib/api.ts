import { createClient } from '@metagptx/web-sdk';
import { getAPIBaseURL } from './config';
import { clearStoredAppUser } from './appAuth';

// Get the auth token with proper Bearer formatting
function getAuthHeader() {
  if (typeof window === 'undefined') return null;
  const token = window.localStorage.getItem('auth_token');
  if (!token) {
    console.warn('No auth token found in localStorage');
    return null;
  }
  console.debug('Auth token found, length:', token.length);
  return `Bearer ${token}`;
}

function clearExpiredAuth() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem('auth_token');
  clearStoredAppUser();
  window.location.href = '/login';
}

// Create client instance with authentication
export const client = createClient({
  baseURL: 'http://localhost:8000',
  getAuthToken: () => {
    const token = window.localStorage.getItem('auth_token');
    if (!token) {
      console.warn('[API] No auth token in localStorage');
      return null;
    }
    console.debug('[API] Using auth token from localStorage');
    return token;
  },
  // Override default headers to ensure Bearer format
  headers: {
    'Content-Type': 'application/json',
  },
});

// Manual API method for authenticated calls with explicit Bearer token
export async function makeAuthenticatedRequest(
  endpoint: string,
  method: string = 'GET',
  data?: any
) {
  const baseURL = getAPIBaseURL() || 'http://localhost:8000';
  const url = `${baseURL}${endpoint}`;
  const token = window.localStorage.getItem('auth_token');

  console.log(`[API] ${method} ${url}, token: ${token ? 'present' : 'MISSING'}`);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method,
    headers,
  };

  if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    config.body = JSON.stringify(data);
  }

  const response = await fetch(url, config);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error(`[API] Error ${response.status}:`, errorData);

    if (response.status === 401 || response.status === 403) {
      clearExpiredAuth();
    }

    throw {
      status: response.status,
      data: errorData,
    };
  }

  return response.json();
}
