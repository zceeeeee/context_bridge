import { Platform, generateId } from '@context-bridge/core';
export class ClaudeParser {
    platform = Platform.Claude;
    canParse(data) {
        try {
            const parsed = typeof data === 'string' ? JSON.parse(data) : data;
            // Claude export can be an array or an object with a conversations array
            const conversations = this.extractConversations(parsed);
            if (conversations.length === 0)
                return false;
            return this.isClaudeConversation(conversations[0]);
        }
        catch {
            return false;
        }
    }
    parse(data) {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data;
        const conversations = this.extractConversations(parsed);
        return conversations
            .filter((c) => this.isClaudeConversation(c))
            .map((c) => this.parseConversation(c));
    }
    extractConversations(parsed) {
        if (Array.isArray(parsed)) {
            return parsed;
        }
        if (typeof parsed === 'object' && parsed !== null) {
            const obj = parsed;
            // Could be { conversations: [...] } or { chats: [...] }
            if (Array.isArray(obj.conversations))
                return obj.conversations;
            if (Array.isArray(obj.chats))
                return obj.chats;
            // Single conversation object
            if (obj.uuid && obj.chat_messages)
                return [obj];
        }
        return [];
    }
    isClaudeConversation(obj) {
        if (typeof obj !== 'object' || obj === null)
            return false;
        const conv = obj;
        return (typeof conv.uuid === 'string' &&
            Array.isArray(conv.chat_messages));
    }
    parseConversation(conv) {
        const messages = conv.chat_messages.map((msg) => this.parseMessage(msg));
        return {
            id: conv.uuid,
            platform: Platform.Claude,
            title: conv.name ?? 'Untitled Conversation',
            messages,
            createdAt: this.safeISO(conv.created_at),
            updatedAt: this.safeISO(conv.updated_at),
            metadata: {
                account_uuid: conv.account?.uuid,
            },
        };
    }
    parseMessage(msg) {
        const role = msg.sender === 'human' ? 'user' : 'assistant';
        // Extract content from text field or content blocks
        let content = msg.text ?? '';
        if (!content && msg.content && msg.content.length > 0) {
            content = msg.content
                .filter((block) => block.type === 'text' && block.text)
                .map((block) => block.text)
                .join('\n');
        }
        return {
            id: msg.uuid ?? generateId(),
            role,
            content,
            createdAt: this.safeISO(msg.created_at),
            metadata: {
                has_attachments: Boolean(msg.attachments?.length) || Boolean(msg.files?.length),
            },
        };
    }
    safeISO(dateStr) {
        if (!dateStr)
            return undefined;
        try {
            return new Date(dateStr).toISOString();
        }
        catch {
            return undefined;
        }
    }
}
//# sourceMappingURL=claude-parser.js.map