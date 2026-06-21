const serverStatusEl = document.getElementById('serverStatus');
const captureStatusEl = document.getElementById('captureStatus');
const lastSyncEl = document.getElementById('lastSync');
const bufferSizeEl = document.getElementById('bufferSize');
const btnFlush = document.getElementById('btnFlush');
const btnImportHistory = document.getElementById('btnImportHistory');
const btnOpenApp = document.getElementById('btnOpenApp');
const btnSettings = document.getElementById('btnSettings');

function sendToBackground(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, resolve);
  });
}

function formatTime(isoString) {
  if (!isoString) return 'Never';
  try {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleDateString();
  } catch {
    return isoString;
  }
}

async function updateStatus() {
  // Check server health
  const health = await sendToBackground({ type: 'CHECK_HEALTH' });
  if (health?.status === 'ok') {
    serverStatusEl.innerHTML = '<span class="status-dot dot-green"></span>Connected';
  } else {
    serverStatusEl.innerHTML = '<span class="status-dot dot-red"></span>Disconnected';
  }

  // Get status
  const status = await sendToBackground({ type: 'GET_STATUS' });
  if (status) {
    lastSyncEl.textContent = formatTime(status.lastSyncTime);
    bufferSizeEl.textContent = String(status.bufferSize || 0);

    if (status.syncStatus?.phase === 'offline') {
      captureStatusEl.innerHTML = '<span class="status-dot dot-yellow"></span>Offline (' + (status.offlineQueueSize || 0) + ' queued)';
    } else {
      captureStatusEl.innerHTML = '<span class="status-dot dot-green"></span>Active';
    }
  }
}

btnFlush.addEventListener('click', async () => {
  btnFlush.textContent = 'Syncing...';
  btnFlush.disabled = true;
  await sendToBackground({ type: 'FLUSH_NOW' });
  await updateStatus();
  btnFlush.textContent = 'Sync Now';
  btnFlush.disabled = false;
});

btnImportHistory.addEventListener('click', async () => {
  btnImportHistory.textContent = '⏳ Scraping...';
  btnImportHistory.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const platform = detectPlatform(tab?.url);

    if (!platform) {
      btnImportHistory.textContent = '❌ Not on AI site';
      setTimeout(() => { btnImportHistory.textContent = '📥 Import All History'; btnImportHistory.disabled = false; }, 2000);
      return;
    }

    const result = await sendToBackground({
      type: 'SCRAPE_HISTORY',
      payload: { platform, maxConversations: 200 },
    });

    btnImportHistory.textContent = `✅ Imported ${result?.imported || 0}`;
    setTimeout(() => { btnImportHistory.textContent = '📥 Import All History'; btnImportHistory.disabled = false; }, 3000);
  } catch (err) {
    btnImportHistory.textContent = '❌ ' + (err.message || 'Failed');
    setTimeout(() => { btnImportHistory.textContent = '📥 Import All History'; btnImportHistory.disabled = false; }, 3000);
  }
});

function detectPlatform(url) {
  if (!url) return null;
  if (url.includes('chatgpt.com') || url.includes('chat.openai.com')) return 'chatgpt';
  if (url.includes('claude.ai')) return 'claude';
  if (url.includes('gemini.google.com')) return 'gemini';
  if (url.includes('chat.codex.openai.com')) return 'codex';
  return null;
}

btnOpenApp.addEventListener('click', () => {
  chrome.tabs.create({ url: 'http://localhost:5173' });
});

btnSettings.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

updateStatus();
setInterval(updateStatus, 5000);
