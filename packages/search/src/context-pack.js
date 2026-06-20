import { ConversationStore, MessageStore, MemoryStore, ProjectStore } from '@context-bridge/storage';
import { searchConversations, searchMessages, searchMemories } from './fts.js';
// ==================== Token Counting ====================
/**
 * Estimate token count for text.
 * Chinese characters: ~2 tokens each
 * English words: ~1 token each
 */
export function estimateTokens(text) {
    if (!text)
        return 0;
    let tokens = 0;
    let inWord = false;
    for (const char of text) {
        // CJK Unified Ideographs range
        if (isChinese(char)) {
            tokens += 2;
            inWord = false;
        }
        else if (/\s/.test(char)) {
            if (inWord) {
                tokens += 1;
                inWord = false;
            }
        }
        else if (/[a-zA-Z0-9]/.test(char)) {
            inWord = true;
        }
        else {
            // Punctuation and other characters
            if (inWord) {
                tokens += 1;
                inWord = false;
            }
            tokens += 1;
        }
    }
    if (inWord)
        tokens += 1;
    return tokens;
}
function isChinese(char) {
    const code = char.charCodeAt(0);
    return ((code >= 0x4e00 && code <= 0x9fff) || // CJK Unified Ideographs
        (code >= 0x3400 && code <= 0x4dbf) || // CJK Unified Ideographs Extension A
        (code >= 0x20000 && code <= 0x2a6df) || // CJK Unified Ideographs Extension B
        (code >= 0xf900 && code <= 0xfaff) || // CJK Compatibility Ideographs
        (code >= 0x2f800 && code <= 0x2fa1f) // CJK Compatibility Ideographs Supplement
    );
}
// ==================== Context Pack Builder ====================
export class ContextPackBuilder {
    conversationStore;
    messageStore;
    memoryStore;
    projectStore;
    constructor(db) {
        this.conversationStore = new ConversationStore(db);
        this.messageStore = new MessageStore(db);
        this.memoryStore = new MemoryStore(db);
        this.projectStore = new ProjectStore(db);
    }
    /**
     * Build a context pack from a search query.
     * Searches conversations, messages, and memories, then assembles
     * a token-budget-aware context pack.
     */
    build(options) {
        const { query, maxTokens = 4000, conversationLimit = 5, messageLimit = 10, memoryLimit = 10, includeProject = true, minConfidence = 0, } = options;
        const searchOpts = {
            query,
            limit: Math.max(conversationLimit, messageLimit, memoryLimit),
        };
        // Gather results from all sources
        const convResults = searchConversations({ ...searchOpts, limit: conversationLimit });
        const msgResults = searchMessages({ ...searchOpts, limit: messageLimit });
        const memResults = searchMemories({ ...searchOpts, limit: memoryLimit });
        // Build candidate items
        const candidates = [];
        for (const r of convResults) {
            const content = this.formatConversation(r);
            candidates.push({
                type: 'conversation',
                id: r.item.id,
                content,
                relevance: this.normalizeRank(r.rank),
                tokens: estimateTokens(content),
                metadata: { platform: r.item.platform, title: r.item.title },
            });
        }
        for (const r of msgResults) {
            const content = this.formatMessage(r);
            candidates.push({
                type: 'message',
                id: r.item.id,
                content,
                relevance: this.normalizeRank(r.rank),
                tokens: estimateTokens(content),
                metadata: { role: r.item.role, conversationId: r.item.conversationId },
            });
        }
        for (const r of memResults) {
            if (minConfidence > 0 && r.item.confidence < minConfidence)
                continue;
            const content = this.formatMemory(r);
            candidates.push({
                type: 'memory',
                id: r.item.id,
                content,
                relevance: this.normalizeRank(r.rank) * r.item.confidence,
                tokens: estimateTokens(content),
                metadata: { type: r.item.type, confidence: r.item.confidence },
            });
        }
        // Sort by relevance descending
        candidates.sort((a, b) => b.relevance - a.relevance);
        // Greedy selection within token budget
        const selected = [];
        let totalTokens = 0;
        let truncated = false;
        for (const item of candidates) {
            if (totalTokens + item.tokens > maxTokens) {
                truncated = true;
                break;
            }
            selected.push(item);
            totalTokens += item.tokens;
        }
        // Optionally add related project info
        if (includeProject && totalTokens < maxTokens) {
            const projectIds = new Set();
            for (const item of selected) {
                if (item.type === 'conversation') {
                    const conv = this.conversationStore.getById(item.id);
                    if (conv?.projectId)
                        projectIds.add(conv.projectId);
                }
            }
            for (const pid of projectIds) {
                if (totalTokens >= maxTokens)
                    break;
                const project = this.projectStore.getById(pid);
                if (!project)
                    continue;
                const content = this.formatProject(project);
                const tokens = estimateTokens(content);
                if (totalTokens + tokens > maxTokens) {
                    truncated = true;
                    break;
                }
                selected.push({
                    type: 'project',
                    id: project.id,
                    content,
                    relevance: 0.5,
                    tokens,
                    metadata: { name: project.name, status: project.status },
                });
                totalTokens += tokens;
            }
        }
        return {
            query,
            items: selected,
            totalTokens,
            maxTokens,
            truncated,
            generatedAt: new Date().toISOString(),
        };
    }
    /**
     * Build a context pack scoped to a specific project.
     * Includes all conversations and memories linked to the project.
     */
    buildForProject(projectId, maxTokens = 8000) {
        const project = this.projectStore.getById(projectId);
        if (!project) {
            return {
                query: `project:${projectId}`,
                items: [],
                totalTokens: 0,
                maxTokens,
                truncated: false,
                generatedAt: new Date().toISOString(),
            };
        }
        const items = [];
        let totalTokens = 0;
        // Add project description
        const projectContent = this.formatProject(project);
        const projectTokens = estimateTokens(projectContent);
        if (totalTokens + projectTokens <= maxTokens) {
            items.push({
                type: 'project',
                id: project.id,
                content: projectContent,
                relevance: 1.0,
                tokens: projectTokens,
                metadata: { name: project.name },
            });
            totalTokens += projectTokens;
        }
        // Add conversations linked to project
        for (const convId of project.conversationIds) {
            if (totalTokens >= maxTokens)
                break;
            const conv = this.conversationStore.getById(convId);
            if (!conv)
                continue;
            const content = `Conversation: ${conv.title}\nSummary: ${conv.summary ?? '(none)'}\nTags: ${conv.tags.join(', ')}`;
            const tokens = estimateTokens(content);
            if (totalTokens + tokens > maxTokens)
                break;
            items.push({
                type: 'conversation',
                id: conv.id,
                content,
                relevance: 0.8,
                tokens,
                metadata: { platform: conv.platform, title: conv.title },
            });
            totalTokens += tokens;
        }
        // Add memories linked to project
        const allMemories = this.memoryStore.getAll();
        const projectMemories = allMemories.filter((m) => m.projectId === projectId || m.sourceConversations.some((cid) => project.conversationIds.includes(cid)));
        for (const mem of projectMemories) {
            if (totalTokens >= maxTokens)
                break;
            const content = `[${mem.type}] ${mem.content} (confidence: ${mem.confidence})`;
            const tokens = estimateTokens(content);
            if (totalTokens + tokens > maxTokens)
                break;
            items.push({
                type: 'memory',
                id: mem.id,
                content,
                relevance: mem.confidence,
                tokens,
                metadata: { type: mem.type, confidence: mem.confidence },
            });
            totalTokens += tokens;
        }
        return {
            query: `project:${project.name}`,
            items,
            totalTokens,
            maxTokens,
            truncated: totalTokens >= maxTokens,
            generatedAt: new Date().toISOString(),
        };
    }
    // ==================== Formatters ====================
    formatConversation(r) {
        const parts = [`Conversation: ${r.item.title}`];
        if (r.item.summary)
            parts.push(`Summary: ${r.item.summary}`);
        if (r.item.tags.length > 0)
            parts.push(`Tags: ${r.item.tags.join(', ')}`);
        parts.push(`Platform: ${r.item.platform}`);
        if (r.snippet)
            parts.push(`Match: ${stripHtml(r.snippet)}`);
        return parts.join('\n');
    }
    formatMessage(r) {
        return `[${r.item.role}] ${r.snippet ? stripHtml(r.snippet) : r.item.content.slice(0, 200)}`;
    }
    formatMemory(r) {
        return `[${r.item.type}] ${r.item.content} (confidence: ${r.item.confidence})`;
    }
    formatProject(project) {
        const parts = [`Project: ${project.name}`];
        if (project.description)
            parts.push(`Description: ${project.description}`);
        parts.push(`Status: ${project.status}`);
        if (project.tags.length > 0)
            parts.push(`Tags: ${project.tags.join(', ')}`);
        return parts.join('\n');
    }
    /**
     * Normalize FTS5 rank to 0-1 range.
     * FTS5 rank is negative (closer to 0 = more relevant).
     */
    normalizeRank(rank) {
        // rank is negative; map to 0-1 where -1 -> ~1, -10 -> ~0.1
        return Math.min(1, Math.max(0, 1 / (1 + Math.abs(rank))));
    }
}
// ==================== Utilities ====================
function stripHtml(html) {
    return html.replace(/<[^>]*>/g, '');
}
//# sourceMappingURL=context-pack.js.map