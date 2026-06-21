/**
 * ChatGPT history scraper.
 * Uses ChatGPT's backend API to fetch all historical conversations.
 * Works because content scripts share the page's session cookies.
 */

const CHATGPT_API_BASE = 'https://chatgpt.com/backend-api';

/**
 * Fetch the list of all conversations from ChatGPT.
 * @param {number} limit - Max conversations to fetch (default 100)
 * @param {number} offset - Offset for pagination
 * @returns {Promise<Array>} Array of conversation metadata
 */
export async function fetchConversationList(limit = 100, offset = 0) {
  const url = `${CHATGPT_API_BASE}/conversations?offset=${offset}&limit=${limit}&order=updated`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch conversation list: ${response.status}`);
  }

  const data = await response.json();
  return data.items || data.conversations || [];
}

/**
 * Fetch a single conversation with all messages.
 * @param {string} conversationId - The conversation ID
 * @returns {Promise<Object>} Full conversation with messages
 */
export async function fetchConversationDetail(conversationId) {
  const url = `${CHATGPT_API_BASE}/conversation/${conversationId}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch conversation ${conversationId}: ${response.status}`);
  }

  return response.json();
}

/**
 * Convert ChatGPT API conversation to our standard format.
 * @param {Object} conv - Raw conversation from API
 * @returns {Object} Standardized conversation object
 */
export function convertToStandardFormat(conv) {
  const messages = [];

  if (conv.mapping) {
    // ChatGPT uses a tree structure - flatten it
    const sorted = Object.values(conv.mapping)
      .filter(m => m.message?.content?.parts?.length > 0)
      .sort((a, b) => (a.message?.create_time || 0) - (b.message?.create_time || 0));

    for (const node of sorted) {
      const msg = node.message;
      if (!msg) continue;

      const role = msg.author?.role;
      if (role !== 'user' && role !== 'assistant') continue;

      const content = msg.content?.parts?.join('\n') || '';
      if (!content) continue;

      messages.push({ role, content });
    }
  }

  return {
    id: conv.id || conv.conversation_id,
    platform: 'chatgpt',
    title: conv.title || 'Untitled',
    url: `https://chatgpt.com/c/${conv.id || conv.conversation_id}`,
    messages,
    createdAt: conv.create_time,
    updatedAt: conv.update_time,
  };
}

/**
 * Fetch ALL historical conversations (with pagination).
 * @param {function} onProgress - Progress callback (current, total)
 * @param {number} maxConversations - Max conversations to fetch
 * @returns {Promise<Array>} All conversations in standard format
 */
export async function fetchAllHistory(onProgress, maxConversations = 500) {
  const allConversations = [];
  let offset = 0;
  const batchSize = 50;

  while (allConversations.length < maxConversations) {
    const items = await fetchConversationList(batchSize, offset);
    if (!items || items.length === 0) break;

    for (const item of items) {
      if (allConversations.length >= maxConversations) break;

      try {
        // Fetch full conversation detail
        const detail = await fetchConversationDetail(item.id || item.conversation_id);
        const converted = convertToStandardFormat(detail);
        allConversations.push(converted);

        if (onProgress) {
          onProgress(allConversations.length, null);
        }

        // Small delay to avoid rate limiting
        await new Promise(r => setTimeout(r, 300));
      } catch (err) {
        console.error(`[Context Bridge] Failed to fetch conversation ${item.id}:`, err);
      }
    }

    offset += items.length;

    // If we got fewer than requested, we've reached the end
    if (items.length < batchSize) break;
  }

  return allConversations;
}
