/**
 * Background service worker for Context Bridge extension.
 * Handles message routing, state management, and orchestrates imports.
 */

import { checkHealth, importData } from './lib/api-client.js';
import {
  getLastSyncTime,
  setLastSyncTime,
  getSyncStatus,
  setSyncStatus,
  addImportHistory,
} from './lib/storage.js';

// ─── Auto-sync rate limiting ────────────────────────────────────────────────

let lastImportTime = 0;
const MIN_IMPORT_INTERVAL = 5000; // 5 seconds minimum between imports

// ─── Message handler ────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch((err) => {
    sendResponse({ error: err.message });
  });
  // Return true to indicate async response
  return true;
});

/**
 * Route incoming messages to the appropriate handler.
 * @param {{type: string, payload?: any}} message
 * @param {chrome.runtime.MessageSender} sender
 * @returns {Promise<any>}
 */
async function handleMessage(message, _sender) {
  switch (message.type) {
    case 'CHECK_HEALTH':
      return handleCheckHealth();

    case 'IMPORT_CURRENT':
      return handleImportCurrent(message.payload);

    case 'IMPORT_ALL':
      return handleImportAll(message.payload);

    case 'GET_STATUS':
      return handleGetStatus();

    case 'CONTENT_DATA':
      return handleContentData(message.payload);

    default:
      throw new Error(`Unknown message type: ${message.type}`);
  }
}

// ─── Handlers ───────────────────────────────────────────────────────────────

async function handleCheckHealth() {
  const result = await checkHealth();
  return result;
}

/**
 * Handle import of data collected from a content script.
 * The content script sends data via CONTENT_DATA, which triggers this.
 */
async function handleImportCurrent(payload) {
  if (!payload || !payload.platform) {
    throw new Error('Invalid payload: missing platform');
  }

  await setSyncStatus({ running: true, phase: 'importing', progress: 0, total: 1 });

  try {
    const result = await importData({
      platform: payload.platform,
      conversations: payload.conversations || [],
      meta: { lastSyncTime: await getLastSyncTime() },
    });

    await setLastSyncTime();
    await addImportHistory({
      timestamp: new Date().toISOString(),
      platform: payload.platform,
      count: result.imported || 0,
      status: 'success',
    });
    await setSyncStatus({ running: false, phase: 'idle', progress: 1, total: 1 });

    return { success: true, ...result };
  } catch (err) {
    await setSyncStatus({ running: false, phase: 'error', progress: 0, total: 1 });
    await addImportHistory({
      timestamp: new Date().toISOString(),
      platform: payload.platform,
      count: 0,
      status: `error: ${err.message}`,
    });
    throw err;
  }
}

/**
 * Handle "Import All History" — sends a request to the active tab's
 * content script to collect all visible conversations.
 */
async function handleImportAll(payload) {
  const platform = payload?.platform;
  if (!platform) {
    throw new Error('Missing platform for import all');
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id) {
    throw new Error('No active tab found');
  }

  await setSyncStatus({ running: true, phase: 'collecting', progress: 0, total: 0 });

  // Ask the content script to collect all history
  const response = await chrome.tabs.sendMessage(tab.id, {
    type: 'COLLECT_ALL',
  });

  if (!response || response.error) {
    await setSyncStatus({ running: false, phase: 'error', progress: 0, total: 0 });
    throw new Error(response?.error || 'Content script collection failed');
  }

  // Now import what we collected
  return handleImportCurrent({
    platform,
    conversations: response.conversations || [],
  });
}

async function handleGetStatus() {
  const status = await getSyncStatus();
  const lastSync = await getLastSyncTime();
  return { syncStatus: status, lastSyncTime: lastSync };
}

/**
 * Handle data pushed from a content script (e.g. on page load or mutation).
 * Applies rate limiting to prevent flooding the server with rapid imports.
 */
async function handleContentData(payload) {
  if (!payload?.platform || !payload?.conversations?.length) {
    return { skipped: true };
  }

  // Rate limit: skip if last import was too recent
  const now = Date.now();
  if (now - lastImportTime < MIN_IMPORT_INTERVAL) {
    return { skipped: true, reason: 'rate_limited' };
  }
  lastImportTime = now;

  return handleImportCurrent(payload);
}

// ─── Extension lifecycle ────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[Context Bridge] Extension installed');
  } else if (details.reason === 'update') {
    console.log('[Context Bridge] Extension updated to', chrome.runtime.getManifest().version);
  }
});
