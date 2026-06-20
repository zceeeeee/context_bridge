/**
 * Content script for ChatGPT (chatgpt.com / chat.openai.com).
 * Collects conversation data from the DOM and sidebar.
 */

(() => {
  'use strict';

  const PLATFORM = 'chatgpt';

  // ─── ChatGPTCollector ───────────────────────────────────────────────────

  class ChatGPTCollector {
    /**
     * Collect the currently open conversation from the DOM.
     * @returns {{title: string, messages: Array<{role: string, content: string, timestamp?: string}>}|null}
     */
    collectCurrentConversation() {
      const title = this._getTitle();
      const messages = this._getMessages();

      if (!messages.length) {
        return null;
      }

      return {
        id: this._getConversationId(),
        title: title || 'Untitled',
        platform: PLATFORM,
        url: window.location.href,
        messages,
        collectedAt: new Date().toISOString(),
      };
    }

    /**
     * Collect the conversation list from the sidebar.
     * @returns {Array<{id: string, title: string, url: string}>}
     */
    collectHistoryList() {
      const items = [];

      // ChatGPT sidebar uses <a> tags under a nav with conversation links
      const links = document.querySelectorAll('nav a[href^="/c/"]');

      for (const link of links) {
        const href = link.getAttribute('href');
        const titleEl = link.querySelector('div') || link;
        const title = titleEl.textContent?.trim();
        if (href && title) {
          items.push({
            id: href.replace('/c/', ''),
            title,
            url: new URL(href, window.location.origin).href,
            platform: PLATFORM,
          });
        }
      }

      return items;
    }

    /**
     * Get the conversation ID from the current URL.
     * @returns {string}
     */
    _getConversationId() {
      const match = window.location.pathname.match(/\/c\/([\w-]+)/);
      return match ? match[1] : `chatgpt_${Date.now()}`;
    }

    /**
     * Get the conversation title from the page.
     * @returns {string}
     */
    _getTitle() {
      // Try the document title first
      const docTitle = document.title.replace(/\s*[|\-–—]\s*ChatGPT$/i, '').trim();
      if (docTitle && docTitle !== 'ChatGPT') {
        return docTitle;
      }

      // Fallback: look for heading in the main content area
      const heading = document.querySelector('h1, [data-testid="conversation-title"]');
      return heading?.textContent?.trim() || '';
    }

    /**
     * Extract messages from the conversation DOM.
     * @returns {Array<{role: string, content: string}>}
     */
    _getMessages() {
      const messages = [];

      // ChatGPT wraps each message in a div with data-message-author-role
      const messageEls = document.querySelectorAll('[data-message-author-role]');

      for (const el of messageEls) {
        const role = el.getAttribute('data-message-author-role');
        if (!role) continue;

        // Get the text content, trying to preserve some structure
        const contentEl = el.querySelector('.markdown') || el.querySelector('.whitespace-pre-wrap') || el;
        const content = this._extractText(contentEl);

        if (content) {
          messages.push({ role: role === 'assistant' ? 'assistant' : 'user', content });
        }
      }

      return messages;
    }

    /**
     * Extract readable text from an element, preserving line breaks.
     * @param {Element} el
     * @returns {string}
     */
    _extractText(el) {
      if (!el) return '';

      // Walk child nodes and build text with line breaks for block elements
      let text = '';
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          text += node.textContent;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          const tag = node.tagName.toLowerCase();
          if (tag === 'br') {
            text += '\n';
          } else if (['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr'].includes(tag)) {
            text += '\n' + this._extractText(node);
          } else if (tag === 'code') {
            text += '`' + node.textContent + '`';
          } else if (tag === 'pre') {
            text += '\n```\n' + node.textContent + '\n```\n';
          } else {
            text += this._extractText(node);
          }
        }
      }
      return text.trim();
    }
  }

  // ─── Message listener ───────────────────────────────────────────────────

  const collector = new ChatGPTCollector();

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'COLLECT_CURRENT') {
      try {
        const data = collector.collectCurrentConversation();
        sendResponse({ conversations: data ? [data] : [] });
      } catch (err) {
        sendResponse({ error: err.message });
      }
      return true;
    }

    if (message.type === 'COLLECT_ALL') {
      try {
        const history = collector.collectHistoryList();
        // We can only collect the full content of the current page.
        // Return the sidebar list + current conversation full content.
        const current = collector.collectCurrentConversation();
        sendResponse({
          conversations: current ? [current] : [],
          historyList: history,
        });
      } catch (err) {
        sendResponse({ error: err.message });
      }
      return true;
    }

    return false;
  });

  // ─── Real-time observation ──────────────────────────────────────────────

  let lastMessageCount = 0;
  let debounceTimer = null;

  function startObserving() {
    // Watch for DOM changes in the main conversation area
    const targetNode = document.querySelector('main') || document.querySelector('[role="main"]') || document.body;

    const observer = new MutationObserver((mutations) => {
      // Debounce: wait 500ms after last mutation
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        checkForNewMessages();
      }, 500);
    });

    observer.observe(targetNode, {
      childList: true,
      subtree: true,
    });

    console.log('[Context Bridge] Real-time observation started');
  }

  function checkForNewMessages() {
    const messages = collector._getMessages();
    if (messages.length > lastMessageCount) {
      lastMessageCount = messages.length;

      // Notify background of new content
      const data = collector.collectCurrentConversation();
      if (data) {
        chrome.runtime.sendMessage({
          type: 'CONTENT_DATA',
          payload: {
            platform: PLATFORM,
            conversations: [data],
          },
        });
      }
    }
  }

  // Initialize observer
  startObserving();
  lastMessageCount = collector._getMessages().length;

  console.log('[Context Bridge] ChatGPT content script loaded');
})();
