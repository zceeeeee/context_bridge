import type Database from 'better-sqlite3';
import type { Project, ProjectStatus } from '@context-bridge/core';
export interface CreateProjectInput {
    name: string;
    description?: string;
    status?: ProjectStatus;
    relatedConversations?: string[];
    artifacts?: string[];
}
export interface UpdateProjectInput {
    name?: string;
    description?: string;
    status?: ProjectStatus;
    relatedConversations?: string[];
    artifacts?: string[];
}
export declare class ProjectStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateProjectInput): Project;
    getById(id: string): Project | null;
    getAll(): Project[];
    getByStatus(status: ProjectStatus): Project[];
    getByConversationId(conversationId: string): Project[];
    update(id: string, input: UpdateProjectInput): Project | null;
    delete(id: string): boolean;
    count(): number;
    private rowToEntity;
}
//# sourceMappingURL=ProjectStore.d.ts.map