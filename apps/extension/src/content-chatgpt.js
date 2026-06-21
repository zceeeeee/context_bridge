/**
 * Content script for ChatGPT (chatgpt.com / chat.openai.com).
 * Automatically captures conversations in real-time.
 */
(() => {
  'use strict';

  // ─── History Scraper ──────────────────────────────────────────────────
  async function fetchChatGPTHistory(maxConversations) {
    const API_BASE = 'https://chatgpt.com/backend-api';
    const allConversations = [];
    let offset = 0;
    const batchSize = 50;

    while (allConversations.length < maxConversations) {
      const response = await fetch(`${API_BASE}/conversations?offset=${offset}&limit=${batchSize}&order=updated`, {
        credentials: 'include',
        headers: { 'Accept': 'application/json' },
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);
      const data = await response.json();
      const items = data.items || data.conversations || [];
      if (items.length === 0) break;

      for (const item of items) {
        if (allConversations.length >= maxConversations) break;
        try {
          const detailResp = await fetch(`${API_BASE}/conversation/${item.id}`, {
            credentials: 'include',
            headers: { 'Accept': 'application/json' },
          });
          if (!detailResp.ok) continue;
          const detail = await detailResp.json();

          const messages = [];
          if (detail.mapping) {
            const sorted = Object.values(detail.mapping)
              .filter(m => m.message?.content?.parts?.length > 0)
              .sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0));
            for (const node of sorted) {
              const msg = node.message;
              if (!msg || (msg.author?.role !== 'user' && msg.author?.role !== 'assistant')) continue;
              const content = msg.content?.parts?.join('\n') || '';
              if (content) messages.push({ role: msg.author.role, content });
            }
          }

          allConversations.push({
            id: detail.id,
            platform: 'chatgpt',
            title: detail.title || 'Untitled',
            url: `https://chatgpt.com/c/${detail.id}`,
            messages,
          });

          await new Promise(r => setTimeout(r, 200));
        } catch (err) {
          console.error('[Context Bridge] Failed to fetch conversation:', err);
        }
      }

      offset += items.length;
      if (items.length < batchSize) break;
    }

    return allConversations;
  }

  const PLATFORM = 'chatgpt';

  // ─── State ─────────────────────────────────────────────────────────────
  let currentConversationId = null;
  let lastMessageCount = 0;
  let debounceTimer = null;
  let isCapturing = false;

  // ─── Message Extraction ────────────────────────────────────────────────

  function getConversationId() {
    const match = window.location.pathname.match(/\/c\/([\w-]+)/);
    return match ? match[1] : null;
  }

  function getTitle() {
    const docTitle = document.title.replace(/\s*[|\-–—]\s*ChatGPT$/i, '').trim();
    if (docTitle && docTitle !== 'ChatGPT') return docTitle;
    const heading = document.querySelector('h1, [data-testid="conversation-title"]');
    return heading?.textContent?.trim() || '';
  }

  function getMessages() {
    const messages = [];
    const messageEls = document.querySelectorAll('[data-message-author-role]');

    for (const el of messageEls) {
      const role = el.getAttribute('data-message-author-role');
      if (!role) continue;

      const contentEl = el.querySelector('.markdown') || el.querySelector('.whitespace-pre-wrap') || el;
      const content = extractText(contentEl);

      if (content) {
        messages.push({
          role: role === 'assistant' ? 'assistant' : 'user',
          content,
        });
      }
    }
    return messages;
  }

  function extractText(el) {
    if (!el) return '';
    let text = '';
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.textContent;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = node.tagName.toLowerCase();
        if (tag === 'br') {
          text += '\n';
        } else if (['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr'].includes(tag)) {
          text += '\n' + extractText(node);
        } else if (tag === 'code') {
          text += '`' + node.textContent + '`';
        } else if (tag === 'pre') {
          text += '\n```\n' + node.textContent + '\n```\n';
        } else {
          text += extractText(node);
        }
      }
    }
    return text.trim();
  }

  // ─── Capture Logic ─────────────────────────────────────────────────────

  function captureAndSend() {
    const conversationId = getConversationId();
    if (!conversationId) return;

    const messages = getMessages();
    if (messages.length === 0) return;

    // Only send if message count changed
    if (conversationId === currentConversationId && messages.length <= lastMessageCount) {
      return;
    }

    currentConversationId = conversationId;
    lastMessageCount = messages.length;

    const data = {
      id: conversationId,
      platform: PLATFORM,
      title: getTitle() || 'Untitled',
      url: window.location.href,
      messages,
      capturedAt: new Date().toISOString(),
    };

    // Send to background worker
    chrome.runtime.sendMessage({
      type: 'CONVERSATION_CAPTURED',
      payload: data,
    }).catch(() => {
      // Extension context may be invalidated, ignore
    });
  }

  // ─── DOM Observation ───────────────────────────────────────────────────

  function startObserving() {
    const targetNode = document.querySelector('main') || document.querySelector('[role="main"]') || document.body;

    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        captureAndSend();
      }, 800);
    });

    observer.observe(targetNode, {
      childList: true,
      subtree: true,
    });

    console.log('[Context Bridge] ChatGPT auto-capture active');
  }

  // ─── URL Change Detection (SPA navigation) ─────────────────────────────

  let lastUrl = window.location.href;

  function watchUrlChanges() {
    setInterval(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        currentConversationId = null;
        lastMessageCount = 0;
        // Small delay to let the new page render
        setTimeout(captureAndSend, 1500);
      }
    }, 1000);
  }

  // ─── Initialize ────────────────────────────────────────────────────────

  function init() {
    // Initial capture
    setTimeout(captureAndSend, 2000);

    // Start observing
    startObserving();
    watchUrlChanges();
  }

  // Only run on conversation pages
  if (window.location.pathname.includes('/c/') || window.location.pathname === '/') {
    init();
  }

  // Also watch for navigation to conversation pages
  setInterval(() => {
    if (window.location.pathname.includes('/c/') && !isCapturing) {
      isCapturing = true;
      init();
    } else if (!window.location.pathname.includes('/c/') && !window.location.pathname === '/') {
      isCapturing = false;
    }
  }, 2000);

  // ─── Message Handler ──────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'SCRAPE_PLATFORM_HISTORY') {
      fetchChatGPTHistory(message.payload?.maxConversations || 100)
        .then(conversations => {
          sendResponse({ conversations, count: conversations.length });
        })
        .catch(err => {
          sendResponse({ error: err.message });
        });
      return true;
    }
  });
})();
