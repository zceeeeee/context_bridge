const serverUrlInput = document.getElementById('serverUrl');
const autoSyncCheckbox = document.getElementById('autoSync');
const syncIntervalInput = document.getElementById('syncInterval');
const saveBtn = document.getElementById('saveBtn');
const statusEl = document.getElementById('status');

// Load saved settings
chrome.storage.sync.get(['serverUrl', 'autoSync', 'syncInterval'], (data) => {
  if (data.serverUrl) serverUrlInput.value = data.serverUrl;
  if (data.autoSync !== undefined) autoSyncCheckbox.checked = data.autoSync;
  if (data.syncInterval) syncIntervalInput.value = data.syncInterval;
});

saveBtn.addEventListener('click', () => {
  const settings = {
    serverUrl: serverUrlInput.value.trim() || 'http://localhost:3000',
    autoSync: autoSyncCheckbox.checked,
    syncInterval: parseInt(syncIntervalInput.value, 10) || 5,
  };

  chrome.storage.sync.set(settings, () => {
    statusEl.textContent = 'Settings saved!';
    statusEl.style.display = 'block';
    setTimeout(() => { statusEl.style.display = 'none'; }, 2000);
  });
});
