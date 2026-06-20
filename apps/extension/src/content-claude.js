/**
 * Content script for Claude (claude.ai).
 * Collects conversation data from the DOM and sidebar.
 */

(() => {
  'use strict';

  const PLATFORM = 'claude';

  // ─── ClaudeCollector ────────────────────────────────────────────────────

  class ClaudeCollector {
    /**
     * Collect the currently open conversation from the DOM.
     * @returns {{title: string, messages: Array<{role: string, content: string}>}|null}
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

      // Claude sidebar uses links with href starting with /chat/
      const links = document.querySelectorAll('a[href*="/chat/"]');

      for (const link of links) {
        const href = link.getAttribute('href');
        const title = link.textContent?.trim();
        if (href && title) {
          const match = href.match(/\/chat\/([\w-]+)/);
          const id = match ? match[1] : href;
          items.push({
            id,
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
      const match = window.location.pathname.match(/\/chat\/([\w-]+)/);
      return match ? match[1] : `claude_${Date.now()}`;
    }

    /**
     * Get the conversation title from the page.
     * @returns {string}
     */
    _getTitle() {
      const docTitle = document.title.replace(/\s*[|\-–—]\s*Claude$/i, '').trim();
      if (docTitle && docTitle !== 'Claude') {
        return docTitle;
      }

      // Fallback: look for heading elements
      const heading = document.querySelector('h1, h2');
      return heading?.textContent?.trim() || '';
    }

    /**
     * Extract messages from the conversation DOM.
     * Claude uses font-based role indicators and message containers.
     * @returns {Array<{role: string, content: string}>}
     */
    _getMessages() {
      const messages = [];

      // Claude uses data attributes or specific class patterns for messages.
      // Strategy: find message containers and determine role from context.
      const messageContainers = document.querySelectorAll(
        '[data-testid="message"], .font-user-message, .font-claude-message'
      );

      if (messageContainers.length > 0) {
        for (const el of messageContainers) {
          const role = this._detectRole(el);
          const content = this._extractText(el);
          if (content) {
            messages.push({ role, content });
          }
        }
        return messages;
      }

      // Fallback: look for the conversation turn pattern
      // Claude renders messages in alternating divs with specific structures
      const allTurns = document.querySelectorAll(
        '.conversation-container > div, [class*="Message"], [class*="message"]'
      );

      for (const turn of allTurns) {
        const role = this._detectRole(turn);
        const content = this._extractText(turn);
        if (content && content.length > 1) {
          messages.push({ role, content });
        }
      }

      return messages;
    }

    /**
     * Detect the role of a message element.
     * @param {Element} el
     * @returns {'user' | 'assistant'}
     */
    _detectRole(el) {
      // Check for explicit role indicators
      const text = el.className || '';

      if (text.includes('user') || text.includes('Human')) {
        return 'user';
      }
      if (text.includes('claude') || text.includes('assistant') || text.includes('Assistant')) {
        return 'assistant';
      }

      // Check for data attributes
      const roleAttr = el.getAttribute('data-role') || el.getAttribute('data-author');
      if (roleAttr) {
        return roleAttr.toLowerCase().includes('user') ? 'user' : 'assistant';
      }

      // Check for the font-based classes Claude uses
      const hasUserFont = el.querySelector('.font-user-message') || el.closest('.font-user-message');
      const hasClaudeFont = el.querySelector('.font-claude-message') || el.closest('.font-claude-message');

      if (hasUserFont) return 'user';
      if (hasClaudeFont) return 'assistant';

      // Default: alternate based on position (less reliable)
      return 'assistant';
    }

    /**
     * Extract readable text from an element.
     * @param {Element} el
     * @returns {string}
     */
    _extractText(el) {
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

  const collector = new ClaudeCollector();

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

  console.log('[Context Bridge] Claude content script loaded');
})();
