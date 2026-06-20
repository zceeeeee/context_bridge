export declare enum Platform {
    ChatGPT = "chatgpt",
    Claude = "claude",
    Gemini = "gemini",
    Codex = "codex"
}
export declare enum RawStatus {
    Pending = "pending",
    Parsing = "parsing",
    Parsed = "parsed",
    Failed = "failed"
}
export declare enum MessageBlockType {
    Text = "text",
    Code = "code",
    Image = "image",
    File = "file",
    ToolCall = "tool_call",
    ToolResult = "tool_result"
}
export declare enum MemoryType {
    Preference = "preference",
    Skill = "skill",
    Workflow = "workflow",
    Constraint = "constraint",
    Decision = "decision",
    Project = "project",
    Fact = "fact"
}
export declare enum ProjectStatus {
    Active = "active",
    Archived = "archived"
}
export declare enum ImportStatus {
    Pending = "pending",
    Running = "running",
    Completed = "completed",
    Failed = "failed",
    Partial = "partial"
}
export interface Conversation {
    id: string;
    platform: Platform;
    title: string;
    summary?: string;
    tags: string[];
    messageCount: number;
    createdAt: string;
    updatedAt: string;
    importedAt: string;
    projectId?: string;
}
export interface Message {
    id: string;
    conversationId: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    blocks: MessageBlock[];
    attachments: Attachment[];
    createdAt: string;
    tokenCount?: number;
}
export interface MessageBlock {
    id: string;
    type: MessageBlockType;
    content: string;
    language?: string;
    metadata?: Record<string, unknown>;
}
export interface Attachment {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
    url?: string;
    localPath?: string;
}
export interface Memory {
    id: string;
    type: MemoryType;
    content: string;
    confidence: number;
    source: string;
    sourceConversations: string[];
    conversationId?: string;
    projectId?: string;
    createdAt: string;
    updatedAt: string;
}
export interface Project {
    id: string;
    name: string;
    description?: string;
    status: ProjectStatus;
    conversationIds: string[];
    artifactIds: string[];
    tags: string[];
    createdAt: string;
    updatedAt: string;
}
export interface Artifact {
    id: string;
    projectId: string;
    filename: string;
    mimeType: string;
    size: number;
    url?: string;
    localPath?: string;
    description?: string;
    createdAt: string;
}
export interface ImportTask {
    id: string;
    platform: Platform;
    status: ImportStatus;
    source: string;
    totalItems: number;
    processedItems: number;
    failedItems: number;
    errors: ImportError[];
    startedAt: string;
    completedAt?: string;
}
export interface ImportError {
    itemIndex: number;
    message: string;
    rawInput?: string;
}
//# sourceMappingURL=types.d.ts.map