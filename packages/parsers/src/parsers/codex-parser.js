import { Platform, generateId } from '@context-bridge/core';
export class CodexParser {
    platform = Platform.Codex;
    canParse(data) {
        try {
            const parsed = typeof data === 'string' ? JSON.parse(data) : data;
            const sessions = this.extractSessions(parsed);
            if (sessions.length === 0)
                return false;
            return this.isCodexSession(sessions[0]);
        }
        catch {
            return false;
        }
    }
    parse(data) {
        const parsed = typeof data === 'string' ? JSON.parse(data) : data;
        const sessions = this.extractSessions(parsed);
        return sessions
            .filter((s) => this.isCodexSession(s))
            .map((s) => this.parseSession(s));
    }
    extractSessions(parsed) {
        if (Array.isArray(parsed)) {
            return parsed;
        }
        if (typeof parsed === 'object' && parsed !== null) {
            const obj = parsed;
            // Nested session wrapper
            if (obj.session && typeof obj.session === 'object') {
                return [obj.session];
            }
            // Array inside a wrapper
            if (Array.isArray(obj.sessions))
                return obj.sessions;
            if (Array.isArray(obj.history))
                return obj.history;
            if (Array.isArray(obj.entries))
                return obj.entries;
            // Single session object
            if (obj.messages || obj.task || obj.prompt || obj.input) {
                return [obj];
            }
        }
        return [];
    }
    isCodexSession(obj) {
        if (typeof obj !== 'object' || obj === null)
            return false;
        const session = obj;
        // Has messages array (standard format)
        if (Array.isArray(session.messages))
            return true;
        // Has task + messages or task + response
        if (typeof session.task === 'string')
            return true;
        // Has prompt + response (simple format)
        if (typeof session.prompt === 'string' || typeof session.input === 'string')
            return true;
        // Nested session
        if (session.session && typeof session.session === 'object')
            return true;
        return false;
    }
    parseSession(session) {
        // Unwrap nested session
        const inner = session.session ?? session;
        const id = inner.session_id ?? inner.id ?? generateId();
        const messages = this.extractMessages(inner);
        const title = inner.task ?? inner.title ?? this.inferTitle(messages);
        return {
            id,
            platform: Platform.Codex,
            title,
            messages,
            createdAt: this.parseTimestamp(inner.created_at ?? inner.timestamp ?? inner.create_time),
            updatedAt: this.parseTimestamp(inner.created_at ?? inner.timestamp ?? inner.create_time),
            metadata: {
                source: 'codex_cli',
                task: inner.task,
            },
        };
    }
    extractMessages(session) {
        // Standard messages array
        if (Array.isArray(session.messages) && session.messages.length > 0) {
            return session.messages
                .map((msg) => this.parseMessage(msg))
                .filter((m) => m !== null);
        }
        // prompt + response format
        if (session.prompt || session.input) {
            const userContent = session.prompt ?? session.input ?? '';
            const assistantContent = session.response ?? session.output ?? '';
            const msgs = [];
            if (userContent) {
                msgs.push(this.createMessage('user', userContent, session.created_at ?? session.timestamp));
            }
            if (assistantContent) {
                msgs.push(this.createMessage('assistant', assistantContent, session.created_at ?? session.timestamp));
            }
            return msgs;
        }
        return [];
    }
    parseMessage(msg) {
        const role = this.normalizeRole(msg.role ?? 'user');
        const content = msg.content ?? msg.text ?? msg.message ?? '';
        if (!content.trim())
            return null;
        return {
            id: generateId(),
            role,
            content: content.trim(),
            createdAt: this.parseTimestamp(msg.timestamp ?? msg.created_at ?? msg.create_time),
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
    normalizeRole(role) {
        const lower = role.toLowerCase();
        if (lower === 'user' || lower === 'human' || lower === 'prompt')
            return 'user';
        if (lower === 'assistant' || lower === 'ai' || lower === 'model' || lower === 'response') {
            return 'assistant';
        }
        if (lower === 'system')
            return 'system';
        return 'user';
    }
    inferTitle(messages) {
        const firstUser = messages.find((m) => m.role === 'user');
        if (firstUser) {
            const title = firstUser.content.slice(0, 60);
            return title.length < firstUser.content.length ? title + '...' : title;
        }
        return 'Untitled Codex Session';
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
//# sourceMappingURL=codex-parser.js.map