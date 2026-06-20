/**
 * Popup script for Context Bridge extension.
 * Manages UI state, button actions, and communication with background.js.
 */

import {
  getLastSyncTime,
  getServerUrl,
  setServerUrl,
  getSyncStatus,
} from './lib/storage.js';

// ─── DOM references ────────────────────────────────────────────────────────

const statusDot = document.getElementById('statusDot');
const statusLabel = document.getElementById('statusLabel');
const platformBadge = document.getElementById('platformBadge');
const lastSyncEl = document.getElementById('lastSync');
const btnImportCurrent = document.getElementById('btnImportCurrent');
const btnImportAll = document.getElementById('btnImportAll');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');
const serverUrlInput = document.getElementById('serverUrl');
const btnSaveSettings = document.getElementById('btnSaveSettings');

// ─── Platform detection ────────────────────────────────────────────────────

function detectPlatform(url) {
  if (!url) return null;
  if (url.includes('chatgpt.com') || url.includes('chat.openai.com')) return 'chatgpt';
  if (url.includes('claude.ai')) return 'claude';
  if (url.includes('gemini.google.com')) return 'gemini';
  if (url.includes('chat.codex.openai.com')) return 'codex';
  return null;
}

// ─── Initialization ────────────────────────────────────────────────────────

async function init() {
  // Check server health
  const health = await sendToBackground({ type: 'CHECK_HEALTH' });
  updateConnectionStatus(health);

  // Load last sync time
  const lastSync = await getLastSyncTime();
  if (lastSync) {
    lastSyncEl.textContent = `Last sync: ${formatTime(lastSync)}`;
  }

  // Detect current platform
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const platform = detectPlatform(tab?.url);

  if (platform) {
    platformBadge.textContent = platform.toUpperCase();
    btnImportCurrent.disabled = false;
    btnImportAll.disabled = false;
  } else {
    platformBadge.textContent = 'Unsupported page';
    platformBadge.style.color = '#dc3545';
  }

  // Load server URL into settings
  const serverUrl = await getServerUrl();
  serverUrlInput.value = serverUrl;

  // Check ongoing sync status
  const syncStatus = await getSyncStatus();
  if (syncStatus?.running) {
    showProgress(syncStatus.progress, syncStatus.total, syncStatus.phase);
  }
}

// ─── UI updates ────────────────────────────────────────────────────────────

function updateConnectionStatus(health) {
  if (health?.status === 'ok') {
    statusDot.className = 'status-dot connected';
    statusLabel.textContent = 'Connected';
  } else {
    statusDot.className = 'status-dot error';
    statusLabel.textContent = 'Disconnected';
  }
}

function showProgress(progress, total, phase) {
  progressContainer.classList.add('active');
  const pct = total > 0 ? Math.round((progress / total) * 100) : 0;
  progressFill.style.width = `${pct}%`;
  progressText.textContent = `${phase || 'Processing'}... ${pct}%`;
}

function hideProgress() {
  progressContainer.classList.remove('active');
  progressFill.style.width = '0%';
}

function setButtonsDisabled(disabled) {
  btnImportCurrent.disabled = disabled;
  btnImportAll.disabled = disabled;
}

function formatTime(isoString) {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);

    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleDateString();
  } catch {
    return isoString;
  }
}

// ─── Background communication ──────────────────────────────────────────────

function sendToBackground(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      resolve(response);
    });
  });
}

// ─── Event handlers ────────────────────────────────────────────────────────

btnImportCurrent.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  setButtonsDisabled(true);
  showProgress(0, 1, 'Collecting');

  try {
    // Ask content script to collect data
    const collected = await new Promise((resolve) => {
      chrome.tabs.sendMessage(tab.id, { type: 'COLLECT_CURRENT' }, resolve);
    });

    if (collected?.error) {
      throw new Error(collected.error);
    }

    if (!collected?.conversations?.length) {
      progressText.textContent = 'No conversations found on this page';
      setTimeout(hideProgress, 2000);
      setButtonsDisabled(false);
      return;
    }

    showProgress(0, 1, 'Importing');

    // Send to background for import
    const platform = detectPlatform(tab.url);
    const result = await sendToBackground({
      type: 'IMPORT_CURRENT',
      payload: { platform, conversations: collected.conversations },
    });

    if (result?.error) {
      throw new Error(result.error);
    }

    showProgress(1, 1, 'Done');
    const lastSync = await getLastSyncTime();
    if (lastSync) {
      lastSyncEl.textContent = `Last sync: ${formatTime(lastSync)}`;
    }
    setTimeout(hideProgress, 1500);
  } catch (err) {
    progressText.textContent = `Error: ${err.message}`;
    setTimeout(hideProgress, 3000);
  } finally {
    setButtonsDisabled(false);
  }
});

btnImportAll.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  const platform = detectPlatform(tab.url);
  if (!platform) return;

  setButtonsDisabled(true);
  showProgress(0, 0, 'Collecting history');

  try {
    const result = await sendToBackground({
      type: 'IMPORT_ALL',
      payload: { platform },
    });

    if (result?.error) {
      throw new Error(result.error);
    }

    showProgress(1, 1, 'Done');
    const lastSync = await getLastSyncTime();
    if (lastSync) {
      lastSyncEl.textContent = `Last sync: ${formatTime(lastSync)}`;
    }
    setTimeout(hideProgress, 1500);
  } catch (err) {
    progressText.textContent = `Error: ${err.message}`;
    setTimeout(hideProgress, 3000);
  } finally {
    setButtonsDisabled(false);
  }
});

// Settings panel toggle
settingsToggle.addEventListener('click', () => {
  settingsPanel.classList.toggle('active');
});

// Save settings
btnSaveSettings.addEventListener('click', async () => {
  const url = serverUrlInput.value.trim();
  if (!url) return;

  await setServerUrl(url);

  // Re-check health with new URL
  const health = await sendToBackground({ type: 'CHECK_HEALTH' });
  updateConnectionStatus(health);

  settingsPanel.classList.remove('active');
});

// ─── Poll sync status ──────────────────────────────────────────────────────

let pollInterval = null;

function startPolling() {
  pollInterval = setInterval(async () => {
    const status = await getSyncStatus();
    if (status?.running) {
      showProgress(status.progress, status.total, status.phase);
    } else if (progressContainer.classList.contains('active')) {
      hideProgress();
    }
  }, 1000);
}

function stopPolling() {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
  }
}

// ─── Start ─────────────────────────────────────────────────────────────────

init();
startPolling();

// Clean up when popup closes
window.addEventListener('unload', stopPolling);
