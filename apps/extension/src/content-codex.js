/**
 * Content script for Codex (chat.codex.openai.com).
 * Auto-captures conversations in real-time.
 */
(() => {
  'use strict';
  const PLATFORM = 'codex';
  let lastMessageCount = 0;
  let debounceTimer = null;

  function getConversationId() {
    const match = window.location.pathname.match(/\/chat\/([\w-]+)/);
    return match ? match[1] : `codex_${Date.now()}`;
  }

  function getTitle() {
    return document.title.replace(/\s*[|\-–—]\s*Codex$/i, '').trim() || 'Untitled';
  }

  function getMessages() {
    const messages = [];
    const messageEls = document.querySelectorAll('[data-message-author-role]');
    for (const el of messageEls) {
      const role = el.getAttribute('data-message-author-role');
      if (!role) continue;
      const content = el.textContent?.trim();
      if (content) messages.push({ role: role === 'assistant' ? 'assistant' : 'user', content });
    }
    return messages;
  }

  function captureAndSend() {
    const messages = getMessages();
    if (messages.length === 0 || messages.length <= lastMessageCount) return;
    lastMessageCount = messages.length;
    chrome.runtime.sendMessage({
      type: 'CONVERSATION_CAPTURED',
      payload: {
        id: getConversationId(),
        platform: PLATFORM,
        title: getTitle(),
        url: window.location.href,
        messages,
        capturedAt: new Date().toISOString(),
      },
    }).catch(() => {});
  }

  function startObserving() {
    const target = document.querySelector('main') || document.body;
    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(captureAndSend, 800);
    });
    observer.observe(target, { childList: true, subtree: true });
    console.log('[Context Bridge] Codex auto-capture active');
  }

  setTimeout(() => { captureAndSend(); startObserving(); }, 2000);
})();
