/**
 * chrome.storage.local wrapper for Context Bridge extension.
 * Handles sync time tracking and general key-value persistence.
 */

const STORAGE_KEYS = {
  LAST_SYNC_TIME: 'cb_lastSyncTime',
  SERVER_URL: 'cb_serverUrl',
  SYNC_STATUS: 'cb_syncStatus',
  IMPORT_HISTORY: 'cb_importHistory',
};

const DEFAULT_SERVER_URL = 'http://localhost:3000';

/**
 * Get a value from chrome.storage.local.
 * @param {string} key
 * @returns {Promise<any>}
 */
export function get(key) {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (result) => {
      resolve(result[key] ?? null);
    });
  });
}

/**
 * Set a value in chrome.storage.local.
 * @param {string} key
 * @param {any} value
 * @returns {Promise<void>}
 */
export function set(key, value) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, resolve);
  });
}

/**
 * Remove a key from chrome.storage.local.
 * @param {string} key
 * @returns {Promise<void>}
 */
export function remove(key) {
  return new Promise((resolve) => {
    chrome.storage.local.remove(key, resolve);
  });
}

/**
 * Get the last sync timestamp (ISO string).
 * @returns {Promise<string|null>}
 */
export function getLastSyncTime() {
  return get(STORAGE_KEYS.LAST_SYNC_TIME);
}

/**
 * Record the current time as last sync timestamp.
 * @returns {Promise<void>}
 */
export function setLastSyncTime() {
  return set(STORAGE_KEYS.LAST_SYNC_TIME, new Date().toISOString());
}

/**
 * Get the configured server URL.
 * @returns {Promise<string>}
 */
export async function getServerUrl() {
  const url = await get(STORAGE_KEYS.SERVER_URL);
  return url || DEFAULT_SERVER_URL;
}

/**
 * Set the server URL.
 * @param {string} url
 * @returns {Promise<void>}
 */
export function setServerUrl(url) {
  return set(STORAGE_KEYS.SERVER_URL, url);
}

/**
 * Get the current sync status.
 * @returns {Promise<{running: boolean, phase: string, progress: number, total: number}|null>}
 */
export function getSyncStatus() {
  return get(STORAGE_KEYS.SYNC_STATUS);
}

/**
 * Update the sync status.
 * @param {{running: boolean, phase: string, progress: number, total: number}} status
 * @returns {Promise<void>}
 */
export function setSyncStatus(status) {
  return set(STORAGE_KEYS.SYNC_STATUS, status);
}

/**
 * Append an entry to the import history log.
 * @param {{timestamp: string, platform: string, count: number, status: string}} entry
 * @returns {Promise<void>}
 */
export async function addImportHistory(entry) {
  const history = (await get(STORAGE_KEYS.IMPORT_HISTORY)) || [];
  history.push(entry);
  // Keep last 100 entries
  if (history.length > 100) {
    history.splice(0, history.length - 100);
  }
  return set(STORAGE_KEYS.IMPORT_HISTORY, history);
}

/**
 * Get the import history log.
 * @returns {Promise<Array>}
 */
export function getImportHistory() {
  return get(STORAGE_KEYS.IMPORT_HISTORY) || [];
}

export { STORAGE_KEYS, DEFAULT_SERVER_URL };
