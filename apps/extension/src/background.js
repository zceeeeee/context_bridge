/**
 * Background service worker for Context Bridge extension.
 * Handles automatic conversation capture with buffering and batching.
 */

import { checkHealth } from './lib/api-client.js';
import {
  getLastSyncTime,
  setLastSyncTime,
  getSyncStatus,
  setSyncStatus,
  addImportHistory,
  getServerUrl,
} from './lib/storage.js';

// ─── State ─────────────────────────────────────────────────────────────────

let conversationBuffer = [];
let flushTimer = null;
let offlineQueue = [];
const BUFFER_SIZE = 5;
const FLUSH_INTERVAL = 10000; // 10 seconds
const MAX_OFFLINE_QUEUE = 100;

// ─── Message handler ────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch((err) => {
    sendResponse({ error: err.message });
  });
  return true;
});

async function handleMessage(message, _sender) {
  switch (message.type) {
    case 'CONVERSATION_CAPTURED':
      return handleCaptured(message.payload);
    case 'CHECK_HEALTH':
      return handleCheckHealth();
    case 'GET_STATUS':
      return handleGetStatus();
    case 'FLUSH_NOW':
      return handleFlushNow();
    case 'SCRAPE_HISTORY':
      return handleScrapeHistory(message.payload);
    case 'HISTORY_PROGRESS':
      return handleHistoryProgress(message.payload);
    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

// ─── Handlers ───────────────────────────────────────────────────────────────

async function handleCaptured(payload) {
  if (!payload?.platform || !payload?.messages?.length) {
    return { skipped: true };
  }

  // Add to buffer
  conversationBuffer.push({
    platform: payload.platform,
    title: payload.title,
    url: payload.url,
    messages: payload.messages,
    tags: payload.tags || [],
  });

  // Update status
  await setSyncStatus({
    running: true,
    phase: 'capturing',
    buffered: conversationBuffer.length,
    sent: 0,
  });

  // Flush if buffer is full
  if (conversationBuffer.length >= BUFFER_SIZE) {
    await flushBuffer();
  } else {
    // Schedule flush
    scheduleFlush();
  }

  return { buffered: conversationBuffer.length };
}

async function handleCheckHealth() {
  try {
    const result = await checkHealth();
    return result;
  } catch (err) {
    return { status: 'error', error: err.message };
  }
}

async function handleGetStatus() {
  const status = await getSyncStatus();
  const lastSync = await getLastSyncTime();
  return {
    syncStatus: status,
    lastSyncTime: lastSync,
    bufferSize: conversationBuffer.length,
    offlineQueueSize: offlineQueue.length,
  };
}

async function handleFlushNow() {
  await flushBuffer();
  return { success: true, remaining: conversationBuffer.length };
}

async function handleScrapeHistory(payload) {
  const { platform, maxConversations = 100 } = payload || {};

  // Get active tab
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab?.id) throw new Error('No active tab found');

  // Send scrape request to content script
  const response = await chrome.tabs.sendMessage(tab.id, {
    type: 'SCRAPE_PLATFORM_HISTORY',
    payload: { platform, maxConversations },
  });

  if (response?.error) {
    throw new Error(response.error);
  }

  return response;
}

async function handleHistoryProgress(payload) {
  // Forward progress updates to the popup/options page
  chrome.runtime.sendMessage({
    type: 'HISTORY_PROGRESS_UPDATE',
    payload,
  }).catch(() => {
    // No listeners (popup closed) — ignore
  });

  return { received: true };
}

// ─── Buffer Management ──────────────────────────────────────────────────────

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushBuffer().catch(console.error);
  }, FLUSH_INTERVAL);
}

async function flushBuffer() {
  if (conversationBuffer.length === 0) return;

  const toSend = [...conversationBuffer];
  conversationBuffer = [];

  try {
    const serverUrl = await getServerUrl();
    const response = await fetch(`${serverUrl}/conversations/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversations: toSend }),
    });

    if (!response.ok) {
      throw new Error(`Server responded ${response.status}`);
    }

    const result = await response.json();
    await setLastSyncTime();
    await addImportHistory({
      timestamp: new Date().toISOString(),
      platform: toSend[0]?.platform || 'mixed',
      count: result.imported || 0,
      status: 'success',
    });

    await setSyncStatus({
      running: false,
      phase: 'idle',
      lastSent: toSend.length,
      lastResult: result,
    });

    // Try to send offline queue
    if (offlineQueue.length > 0) {
      await flushOfflineQueue();
    }
  } catch (err) {
    console.error('[Context Bridge] Failed to send conversations:', err);

    // Add to offline queue
    offlineQueue.push(...toSend);
    if (offlineQueue.length > MAX_OFFLINE_QUEUE) {
      offlineQueue = offlineQueue.slice(-MAX_OFFLINE_QUEUE);
    }

    await setSyncStatus({
      running: false,
      phase: 'offline',
      error: err.message,
      offlineQueueSize: offlineQueue.length,
    });
  }
}

async function flushOfflineQueue() {
  if (offlineQueue.length === 0) return;

  const toSend = [...offlineQueue];
  offlineQueue = [];

  try {
    const serverUrl = await getServerUrl();
    const response = await fetch(`${serverUrl}/conversations/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversations: toSend }),
    });

    if (response.ok) {
      const result = await response.json();
      await setLastSyncTime();
      console.log('[Context Bridge] Offline queue flushed:', result);
    } else {
      // Put back in queue
      offlineQueue.unshift(...toSend);
    }
  } catch (err) {
    // Put back in queue
    offlineQueue.unshift(...toSend);
  }
}

// ─── Periodic offline retry ─────────────────────────────────────────────────

setInterval(() => {
  if (offlineQueue.length > 0) {
    flushOfflineQueue().catch(() => {});
  }
}, 30000); // Every 30 seconds

// ─── Extension lifecycle ────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('[Context Bridge] Extension installed - auto-capture enabled');
  }
});
