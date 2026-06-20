import { type Conversation, type Message } from '@context-bridge/core';
import type { ParsedConversation } from './parsers/parser-interface.js';
export interface NormalizedResult {
    conversation: Conversation;
    messages: Message[];
}
export interface DeduplicationResult {
    isDuplicate: boolean;
    existingId?: string;
    reason?: string;
}
export declare class Normalizer {
    /**
     * Normalize a ParsedConversation into a Conversation + Messages
     * suitable for storage.
     */
    normalize(parsed: ParsedConversation): NormalizedResult;
    /**
     * Normalize multiple ParsedConversations in batch.
     */
    normalizeAll(parsedConversations: ParsedConversation[]): NormalizedResult[];
    /**
     * Generate a deterministic content-based fingerprint for deduplication.
     * Uses conversation title + first user message + message count as the key.
     */
    generateFingerprint(conversation: ParsedConversation): string;
    /**
     * Check if a conversation is likely a duplicate of an existing one.
     * The existingConversations parameter should contain fingerprints of already-imported conversations.
     */
    checkDuplicate(conversation: ParsedConversation, existingFingerprints: Map<string, string>): DeduplicationResult;
    private normalizeMessage;
    private normalizeRole;
    /**
     * Normalize timestamp to ISO 8601 format.
     * Handles: ISO strings, Unix timestamps (seconds), Unix timestamps (ms).
     */
    normalizeTimestamp(value: unknown): string | undefined;
    private normalizeTitle;
    private normalizeContent;
    /**
     * Generate a deterministic ID from a raw ID + context salt.
     * This ensures the same input always produces the same UUID-like ID.
     */
    private normalizeId;
    /**
     * Extract MessageBlock structures from message content.
     * Detects code blocks (```), and treats everything else as text.
     */
    private extractBlocks;
}
//# sourceMappingURL=normalizer.d.ts.map