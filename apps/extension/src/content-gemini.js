/**
 * Content script for Gemini (gemini.google.com).
 * Auto-captures conversations in real-time.
 */
(() => {
  'use strict';
  const PLATFORM = 'gemini';
  let lastMessageCount = 0;
  let debounceTimer = null;

  function getConversationId() {
    // Gemini uses URL path for conversation ID
    const match = window.location.pathname.match(/\/app\/([\w-]+)/);
    return match ? match[1] : `gemini_${Date.now()}`;
  }

  function getTitle() {
    const docTitle = document.title.replace(/\s*[|\-–—]\s*Gemini$/i, '').trim();
    return docTitle && docTitle !== 'Gemini' ? docTitle : '';
  }

  function getMessages() {
    const messages = [];
    // Gemini uses different DOM structure
    const messageEls = document.querySelectorAll('[class*="message-content"], [class*="response-container"]');
    for (const el of messageEls) {
      const content = el.textContent?.trim();
      if (content) {
        // Simple heuristic: alternate user/assistant
        messages.push({ role: messages.length % 2 === 0 ? 'user' : 'assistant', content });
      }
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
        title: getTitle() || 'Untitled',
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
      debounceTimer = setTimeout(captureAndSend, 1000);
    });
    observer.observe(target, { childList: true, subtree: true });
    console.log('[Context Bridge] Gemini auto-capture active');
  }

  setTimeout(() => { captureAndSend(); startObserving(); }, 3000);
})();
