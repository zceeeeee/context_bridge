/**
 * Estimate token count for text.
 * Chinese characters: ~2 tokens each
 * English words: ~1 token each
 */
export declare function estimateTokens(text: string): number;
export interface ContextPackItem {
    type: 'conversation' | 'message' | 'memory' | 'project';
    id: string;
    content: string;
    relevance: number;
    tokens: number;
    metadata?: Record<string, unknown>;
}
export interface ContextPack {
    query: string;
    items: ContextPackItem[];
    totalTokens: number;
    maxTokens: number;
    truncated: boolean;
    generatedAt: string;
}
export interface ContextPackBuildOptions {
    query: string;
    maxTokens?: number;
    conversationLimit?: number;
    messageLimit?: number;
    memoryLimit?: number;
    includeProject?: boolean;
    minConfidence?: number;
}
export declare class ContextPackBuilder {
    private conversationStore;
    private messageStore;
    private memoryStore;
    private projectStore;
    constructor(db?: import('better-sqlite3').Database);
    /**
     * Build a context pack from a search query.
     * Searches conversations, messages, and memories, then assembles
     * a token-budget-aware context pack.
     */
    build(options: ContextPackBuildOptions): ContextPack;
    /**
     * Build a context pack scoped to a specific project.
     * Includes all conversations and memories linked to the project.
     */
    buildForProject(projectId: string, maxTokens?: number): ContextPack;
    private formatConversation;
    private formatMessage;
    private formatMemory;
    private formatProject;
    /**
     * Normalize FTS5 rank to 0-1 range.
     * FTS5 rank is negative (closer to 0 = more relevant).
     */
    private normalizeRank;
}
//# sourceMappingURL=context-pack.d.ts.map