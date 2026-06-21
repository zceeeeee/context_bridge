/**
 * Content script for Claude (claude.ai).
 * Automatically captures conversations in real-time.
 */
(() => {
  'use strict';

  // ─── History Scraper ──────────────────────────────────────────────────
  async function fetchClaudeHistory(maxConversations) {
    const API_BASE = 'https://claude.ai/api';

    // Get organization ID
    const orgResp = await fetch(`${API_BASE}/organizations`, {
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    });
    if (!orgResp.ok) throw new Error('Failed to get org');
    const orgs = await orgResp.json();
    const orgId = orgs[0]?.uuid;
    if (!orgId) throw new Error('No organization found');

    // Get conversation list
    const listResp = await fetch(`${API_BASE}/organizations/${orgId}/chat_conversations?limit=${maxConversations}`, {
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    });
    if (!listResp.ok) throw new Error(`API error: ${listResp.status}`);
    const items = await listResp.json();

    const allConversations = [];
    for (const item of items) {
      if (allConversations.length >= maxConversations) break;
      try {
        const detailResp = await fetch(`${API_BASE}/organizations/${orgId}/chat_conversations/${item.uuid}?rendering_mode=messages`, {
          credentials: 'include',
          headers: { 'Accept': 'application/json' },
        });
        if (!detailResp.ok) continue;
        const detail = await detailResp.json();

        const messages = [];
        if (detail.chat_messages) {
          for (const msg of detail.chat_messages) {
            const role = msg.sender === 'human' ? 'user' : 'assistant';
            let content = '';
            if (Array.isArray(msg.content)) {
              content = msg.content.filter(c => c.type === 'text').map(c => c.text).join('\n');
            } else if (typeof msg.content === 'string') {
              content = msg.content;
            }
            if (content) messages.push({ role, content });
          }
        }

        allConversations.push({
          id: detail.uuid,
          platform: 'claude',
          title: detail.name || 'Untitled',
          url: `https://claude.ai/chat/${detail.uuid}`,
          messages,
        });

        await new Promise(r => setTimeout(r, 300));
      } catch (err) {
        console.error('[Context Bridge] Failed to fetch Claude conversation:', err);
      }
    }

    return allConversations;
  }

  const PLATFORM = 'claude';

  // ─── State ─────────────────────────────────────────────────────────────
  let currentConversationId = null;
  let lastMessageCount = 0;
  let debounceTimer = null;

  // ─── Message Extraction ────────────────────────────────────────────────

  function getConversationId() {
    const match = window.location.pathname.match(/\/chat\/([\w-]+)/);
    return match ? match[1] : null;
  }

  function getTitle() {
    const docTitle = document.title.replace(/\s*[|\-–—]\s*Claude$/i, '').trim();
    if (docTitle && docTitle !== 'Claude') return docTitle;
    // Claude uses a heading in the conversation area
    const heading = document.querySelector('h1, [class*="title"]');
    return heading?.textContent?.trim() || '';
  }

  function getMessages() {
    const messages = [];

    // Claude uses different DOM structure - look for message containers
    const messageEls = document.querySelectorAll('[data-testid*="message"], [class*="message-content"], [class*="MessageContent"]');

    if (messageEls.length === 0) {
      // Fallback: try to find messages by role indicators
      const userMsgs = document.querySelectorAll('[data-is-streaming="false"]');
      // This is a simplified extraction - Claude's DOM is complex
    }

    for (const el of messageEls) {
      // Try to determine role from parent or attributes
      let role = 'assistant';
      const parent = el.closest('[data-testid*="user"], [class*="user"], [data-role="user"]');
      if (parent) role = 'user';

      const content = el.textContent?.trim();
      if (content) {
        messages.push({ role, content });
      }
    }

    return messages;
  }

  // ─── Capture Logic ─────────────────────────────────────────────────────

  function captureAndSend() {
    const conversationId = getConversationId();
    if (!conversationId) return;

    const messages = getMessages();
    if (messages.length === 0) return;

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

    chrome.runtime.sendMessage({
      type: 'CONVERSATION_CAPTURED',
      payload: data,
    }).catch(() => {});
  }

  // ─── DOM Observation ───────────────────────────────────────────────────

  function startObserving() {
    const targetNode = document.querySelector('main') || document.querySelector('[role="main"]') || document.body;

    const observer = new MutationObserver(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(captureAndSend, 1000);
    });

    observer.observe(targetNode, {
      childList: true,
      subtree: true,
    });

    console.log('[Context Bridge] Claude auto-capture active');
  }

  // ─── URL Change Detection ──────────────────────────────────────────────

  let lastUrl = window.location.href;

  function watchUrlChanges() {
    setInterval(() => {
      if (window.location.href !== lastUrl) {
        lastUrl = window.location.href;
        currentConversationId = null;
        lastMessageCount = 0;
        setTimeout(captureAndSend, 2000);
      }
    }, 1000);
  }

  // ─── Initialize ────────────────────────────────────────────────────────

  setTimeout(() => {
    captureAndSend();
    startObserving();
    watchUrlChanges();
    console.log('[Context Bridge] Claude auto-capture initialized');
  }, 2000);

  // ─── Message Handler ──────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'SCRAPE_PLATFORM_HISTORY') {
      fetchClaudeHistory(message.payload?.maxConversations || 100)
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
