/**
 * API client for communicating with the Context Bridge local server.
 */

import { getServerUrl } from './storage.js';

/**
 * Make a request to the local server.
 * @param {string} path - API path (e.g. /health)
 * @param {RequestInit} [options] - fetch options
 * @returns {Promise<any>}
 */
async function request(path, options = {}) {
  const baseUrl = await getServerUrl();
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`;

  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`API error ${response.status}: ${text || response.statusText}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  return response.text();
}

/**
 * Check if the local server is healthy.
 * @returns {Promise<{status: string, version?: string}>}
 */
export async function checkHealth() {
  try {
    const data = await request('/health');
    return { status: 'ok', version: data?.version };
  } catch (err) {
    return { status: 'error', error: err.message };
  }
}

/**
 * Send conversation data to the server for import.
 * @param {Object} payload - The data to import
 * @param {string} payload.platform - Platform identifier (chatgpt, claude, etc.)
 * @param {Array} payload.conversations - Array of conversation objects
 * @param {Object} [payload.meta] - Optional metadata (lastSyncTime, etc.)
 * @returns {Promise<{imported: number, skipped: number, errors: number}>}
 */
export async function importData(payload) {
  return request('/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Get the status of an ongoing import job.
 * @param {string} [jobId] - Optional job ID
 * @returns {Promise<{status: string, progress: number, total: number}>}
 */
export async function getImportStatus(jobId) {
  const query = jobId ? `?jobId=${encodeURIComponent(jobId)}` : '';
  return request(`/import/status${query}`);
}

/**
 * Search conversations on the server.
 * @param {string} query
 * @returns {Promise<Array>}
 */
export async function searchConversations(query) {
  return request(`/search?q=${encodeURIComponent(query)}`);
}

/**
 * List conversations from the server.
 * @param {Object} [params]
 * @param {number} [params.limit]
 * @param {number} [params.offset]
 * @returns {Promise<Array>}
 */
export async function listConversations(params = {}) {
  const qs = new URLSearchParams();
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  const query = qs.toString() ? `?${qs}` : '';
  return request(`/conversations${query}`);
}

/**
 * Send captured conversations to the server in bulk.
 * @param {Array} conversations - Array of conversation objects
 * @returns {Promise<{imported: number, skipped: number}>}
 */
export async function sendConversations(conversations) {
  return request('/conversations/bulk', {
    method: 'POST',
    body: JSON.stringify({ conversations }),
  });
}
