/**
 * Claude history scraper.
 * Uses Claude's API to fetch all historical conversations.
 */

const CLAUDE_API_BASE = 'https://claude.ai/api';

/**
 * Get the user's organization ID (needed for API calls).
 * @returns {Promise<string>} Organization UUID
 */
async function getOrganizationId() {
  const response = await fetch(`${CLAUDE_API_BASE}/organizations`, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch organizations: ${response.status}`);
  }

  const orgs = await response.json();
  if (!orgs || orgs.length === 0) {
    throw new Error('No organizations found');
  }

  return orgs[0].uuid;
}

/**
 * Fetch the list of all conversations from Claude.
 * @param {string} orgId - Organization UUID
 * @param {number} limit - Max conversations per page
 * @returns {Promise<Array>} Array of conversation metadata
 */
export async function fetchConversationList(orgId, limit = 100) {
  const url = `${CLAUDE_API_BASE}/organizations/${orgId}/chat_conversations?limit=${limit}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch conversation list: ${response.status}`);
  }

  return response.json();
}

/**
 * Fetch a single conversation with all messages.
 * @param {string} orgId - Organization UUID
 * @param {string} conversationId - Conversation UUID
 * @returns {Promise<Object>} Full conversation with messages
 */
export async function fetchConversationDetail(orgId, conversationId) {
  const url = `${CLAUDE_API_BASE}/organizations/${orgId}/chat_conversations/${conversationId}?rendering_mode=messages`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch conversation ${conversationId}: ${response.status}`);
  }

  return response.json();
}

/**
 * Convert Claude API conversation to our standard format.
 * @param {Object} conv - Raw conversation from API
 * @returns {Object} Standardized conversation object
 */
export function convertToStandardFormat(conv) {
  const messages = [];

  if (conv.chat_messages) {
    for (const msg of conv.chat_messages) {
      const role = msg.sender === 'human' ? 'user' : 'assistant';
      let content = '';

      if (msg.content) {
        if (Array.isArray(msg.content)) {
          content = msg.content
            .filter(c => c.type === 'text')
            .map(c => c.text)
            .join('\n');
        } else if (typeof msg.content === 'string') {
          content = msg.content;
        }
      }

      if (content) {
        messages.push({ role, content });
      }
    }
  }

  return {
    id: conv.uuid || conv.id,
    platform: 'claude',
    title: conv.name || 'Untitled',
    url: `https://claude.ai/chat/${conv.uuid || conv.id}`,
    messages,
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
  };
}

/**
 * Fetch ALL historical conversations from Claude.
 * @param {function} onProgress - Progress callback (current, total)
 * @param {number} maxConversations - Max conversations to fetch
 * @returns {Promise<Array>} All conversations in standard format
 */
export async function fetchAllHistory(onProgress, maxConversations = 500) {
  const orgId = await getOrganizationId();
  const allConversations = [];

  // Claude returns all conversations in one call (no pagination needed for reasonable counts)
  const items = await fetchConversationList(orgId, Math.min(maxConversations, 1000));

  for (const item of items) {
    if (allConversations.length >= maxConversations) break;

    try {
      const detail = await fetchConversationDetail(orgId, item.uuid);
      const converted = convertToStandardFormat(detail);
      allConversations.push(converted);

      if (onProgress) {
        onProgress(allConversations.length, items.length);
      }

      // Small delay to avoid rate limiting
      await new Promise(r => setTimeout(r, 500));
    } catch (err) {
      console.error(`[Context Bridge] Failed to fetch Claude conversation ${item.uuid}:`, err);
    }
  }

  return allConversations;
}
