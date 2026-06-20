import { Platform, generateId } from '@context-bridge/core';
export class GeminiParser {
    platform = Platform.Gemini;
    canParse(data) {
        try {
            const parsed = typeof data === 'string' ? JSON.parse(data) : data;
            const conversations = this.extractConversations(parsed);
            if (conversations.length === 0)
                return false;
            return this.isGeminiConversation(conversations[0]);
        }
        catch {
            return false;
        }
    }
    parse(data) {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data;
        const conversations = this.extractConversations(parsed);
        return conversations
            .filter((c) => this.isGeminiConversation(c))
            .map((c) => this.parseConversation(c));
    }
    extractConversations(parsed) {
        if (Array.isArray(parsed)) {
            return parsed;
        }
        if (typeof parsed === 'object' && parsed !== null) {
            const obj = parsed;
            // Google Takeout wrapper: { conversations: [...] }
            if (Array.isArray(obj.conversations)) {
                return obj.conversations;
            }
            // Direct object with messages/turns
            if (Array.isArray(obj.messages) || Array.isArray(obj.turns)) {
                return [obj];
            }
            // Single conversation with prompt/response (Bard legacy)
            if (typeof obj.prompt === 'string' && typeof obj.response === 'string') {
                return [obj];
            }
        }
        return [];
    }
    isGeminiConversation(obj) {
        if (typeof obj !== 'object' || obj === null)
            return false;
        const conv = obj;
        // Modern format: has messages or turns array
        if (Array.isArray(conv.messages) || Array.isArray(conv.turns)) {
            return true;
        }
        // Bard legacy format: has prompt and response
        if (typeof conv.prompt === 'string' && typeof conv.response === 'string') {
            return true;
        }
        // Check for Google-specific fields
        if (conv.conversation_id && (conv.title || conv.prompt)) {
            return true;
        }
        return false;
    }
    parseConversation(conv) {
        const id = conv.conversation_id ?? conv.id ?? generateId();
        const messages = this.extractMessages(conv);
        return {
            id,
            platform: Platform.Gemini,
            title: conv.title ?? 'Untitled Gemini Conversation',
            messages,
            createdAt: this.parseTimestamp(conv.create_time ?? conv.created_at),
            updatedAt: this.parseTimestamp(conv.update_time ?? conv.updated_at),
            metadata: {
                source: 'google_takeout',
            },
        };
    }
    extractMessages(conv) {
        // Modern format with messages array
        if (Array.isArray(conv.messages) && conv.messages.length > 0) {
            return conv.messages.map((msg) => this.parseMessage(msg));
        }
        // Turns format
        if (Array.isArray(conv.turns) && conv.turns.length > 0) {
            return conv.turns.map((msg) => this.parseMessage(msg));
        }
        // Bard legacy: prompt + response
        if (conv.prompt && conv.response) {
            return [
                this.createMessage('user', conv.prompt, conv.create_time),
                this.createMessage('model', conv.response, conv.create_time),
            ];
        }
        return [];
    }
    parseMessage(msg) {
        const role = this.normalizeRole(msg.role ?? msg.author ?? 'user');
        const content = this.extractContent(msg);
        const timestamp = this.parseTimestamp(msg.create_time ?? msg.timestamp);
        return {
            id: generateId(),
            role,
            content,
            createdAt: timestamp,
        };
    }
    createMessage(role, content, timestamp) {
        return {
            id: generateId(),
            role: this.normalizeRole(role),
            content,
            createdAt: this.parseTimestamp(timestamp),
        };
    }
    extractContent(msg) {
        // Direct content fields
        if (msg.content)
            return msg.content;
        if (msg.text)
            return msg.text;
        if (msg.message)
            return msg.message;
        // Parts array (multimodal format)
        if (Array.isArray(msg.parts) && msg.parts.length > 0) {
            return msg.parts
                .map((part) => {
                if (typeof part === 'string')
                    return part;
                if (part.text)
                    return part.text;
                return '';
            })
                .filter(Boolean)
                .join('\n');
        }
        return '';
    }
    normalizeRole(role) {
        const lower = role.toLowerCase();
        if (lower === 'user' || lower === 'human')
            return 'user';
        if (lower === 'model' || lower === 'assistant' || lower === 'ai' || lower === 'bard') {
            return 'assistant';
        }
        if (lower === 'system')
            return 'system';
        return 'user';
    }
    parseTimestamp(value) {
        if (!value)
            return undefined;
        if (typeof value === 'string') {
            const date = new Date(value);
            if (!isNaN(date.getTime()))
                return date.toISOString();
        }
        if (typeof value === 'number') {
            const ms = value < 1e12 ? value * 1000 : value;
            return new Date(ms).toISOString();
        }
        return undefined;
    }
}
//# sourceMappingURL=gemini-parser.js.map