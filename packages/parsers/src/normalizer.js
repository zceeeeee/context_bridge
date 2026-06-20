import { createHash } from 'crypto';
import { MessageBlockType, generateId, } from '@context-bridge/core';
export class Normalizer {
    /**
     * Normalize a ParsedConversation into a Conversation + Messages
     * suitable for storage.
     */
    normalize(parsed) {
        const conversationId = this.normalizeId(parsed.id, parsed.platform);
        const now = new Date().toISOString();
        const messages = parsed.messages.map((msg, index) => this.normalizeMessage(msg, conversationId, index));
        const conversation = {
            id: conversationId,
            platform: parsed.platform,
            title: this.normalizeTitle(parsed.title),
            tags: [],
            messageCount: messages.length,
            createdAt: this.normalizeTimestamp(parsed.createdAt) ?? now,
            updatedAt: this.normalizeTimestamp(parsed.updatedAt) ?? now,
            importedAt: now,
        };
        return { conversation, messages };
    }
    /**
     * Normalize multiple ParsedConversations in batch.
     */
    normalizeAll(parsedConversations) {
        return parsedConversations.map((c) => this.normalize(c));
    }
    /**
     * Generate a deterministic content-based fingerprint for deduplication.
     * Uses conversation title + first user message + message count as the key.
     */
    generateFingerprint(conversation) {
        const firstUserMsg = conversation.messages.find((m) => m.role === 'user');
        const key = [
            conversation.platform,
            conversation.title,
            firstUserMsg?.content.slice(0, 200) ?? '',
            conversation.messages.length,
        ].join('||');
        return createHash('sha256').update(key).digest('hex');
    }
    /**
     * Check if a conversation is likely a duplicate of an existing one.
     * The existingConversations parameter should contain fingerprints of already-imported conversations.
     */
    checkDuplicate(conversation, existingFingerprints) {
        const fingerprint = this.generateFingerprint(conversation);
        // Exact fingerprint match
        const existingId = existingFingerprints.get(fingerprint);
        if (existingId) {
            return { isDuplicate: true, existingId, reason: 'exact_fingerprint_match' };
        }
        // Check by platform + normalized title (fuzzy dedup)
        const normalizedTitle = this.normalizeTitle(conversation.title).toLowerCase();
        for (const [fp, id] of existingFingerprints) {
            // We don't store title in fingerprint map, so we rely on exact match only
            // A more sophisticated approach would store metadata alongside fingerprints
            if (fp === fingerprint) {
                return { isDuplicate: true, existingId: id, reason: 'fingerprint_collision' };
            }
        }
        return { isDuplicate: false };
    }
    // ==================== Private Helpers ====================
    normalizeMessage(parsed, conversationId, index) {
        const role = this.normalizeRole(parsed.role);
        const content = this.normalizeContent(parsed.content);
        const blocks = this.extractBlocks(parsed.content, role);
        const now = new Date().toISOString();
        return {
            id: this.normalizeId(parsed.id, 'msg'),
            conversationId,
            role,
            content,
            blocks,
            attachments: [],
            createdAt: this.normalizeTimestamp(parsed.createdAt) ?? now,
        };
    }
    normalizeRole(role) {
        switch (role) {
            case 'user':
                return 'user';
            case 'assistant':
                return 'assistant';
            case 'system':
                return 'system';
            default:
                return 'user';
        }
    }
    /**
     * Normalize timestamp to ISO 8601 format.
     * Handles: ISO strings, Unix timestamps (seconds), Unix timestamps (ms).
     */
    normalizeTimestamp(value) {
        if (!value)
            return undefined;
        if (typeof value === 'string') {
            const date = new Date(value);
            if (!isNaN(date.getTime()))
                return date.toISOString();
            return undefined;
        }
        if (typeof value === 'number') {
            // Heuristic: if < 1e12 it's seconds, otherwise milliseconds
            const ms = value < 1e12 ? value * 1000 : value;
            const date = new Date(ms);
            if (!isNaN(date.getTime()))
                return date.toISOString();
            return undefined;
        }
        return undefined;
    }
    normalizeTitle(title) {
        return (title ?? '').trim() || 'Untitled Conversation';
    }
    normalizeContent(content) {
        return (content ?? '').trim();
    }
    /**
     * Generate a deterministic ID from a raw ID + context salt.
     * This ensures the same input always produces the same UUID-like ID.
     */
    normalizeId(rawId, context) {
        if (!rawId)
            return generateId();
        // If it's already a valid UUID, keep it
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(rawId))
            return rawId;
        // Generate deterministic ID from raw ID
        const hash = createHash('sha256').update(`${context}:${rawId}`).digest('hex');
        return [
            hash.slice(0, 8),
            hash.slice(8, 12),
            `4${hash.slice(13, 16)}`, // version 4 UUID marker
            ((parseInt(hash.slice(16, 17), 16) & 0x3) | 0x8).toString(16) + hash.slice(17, 20),
            hash.slice(20, 32),
        ].join('-');
    }
    /**
     * Extract MessageBlock structures from message content.
     * Detects code blocks (```), and treats everything else as text.
     */
    extractBlocks(content, role) {
        if (!content)
            return [];
        const blocks = [];
        const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
        let lastIndex = 0;
        let match;
        while ((match = codeBlockRegex.exec(content)) !== null) {
            // Text before code block
            if (match.index > lastIndex) {
                const textContent = content.slice(lastIndex, match.index).trim();
                if (textContent) {
                    blocks.push({
                        id: generateId(),
                        type: MessageBlockType.Text,
                        content: textContent,
                    });
                }
            }
            // Code block
            const language = match[1] || undefined;
            const codeContent = match[2].trim();
            if (codeContent) {
                blocks.push({
                    id: generateId(),
                    type: MessageBlockType.Code,
                    content: codeContent,
                    language,
                });
            }
            lastIndex = match.index + match[0].length;
        }
        // Remaining text after last code block (or all text if no code blocks)
        if (lastIndex < content.length) {
            const remaining = content.slice(lastIndex).trim();
            if (remaining) {
                blocks.push({
                    id: generateId(),
                    type: MessageBlockType.Text,
                    content: remaining,
                });
            }
        }
        // Fallback: if no blocks extracted, create a single text block
        if (blocks.length === 0 && content.trim()) {
            blocks.push({
                id: generateId(),
                type: MessageBlockType.Text,
                content: content.trim(),
            });
        }
        return blocks;
    }
}
//# sourceMappingURL=normalizer.js.map