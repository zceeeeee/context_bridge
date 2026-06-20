import type Database from 'better-sqlite3';
import type { Artifact } from '@context-bridge/core';
export interface CreateArtifactInput {
    type: string;
    name: string;
    source?: string;
    linkedProject?: string;
    filePath?: string;
}
export interface UpdateArtifactInput {
    type?: string;
    name?: string;
    source?: string;
    linkedProject?: string;
    filePath?: string;
}
export declare class ArtifactStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateArtifactInput): Artifact;
    getById(id: string): Artifact | null;
    getAll(): Artifact[];
    getByProjectId(projectId: string): Artifact[];
    update(id: string, input: UpdateArtifactInput): Artifact | null;
    delete(id: string): boolean;
    count(): number;
    private rowToEntity;
}
//# sourceMappingURL=ArtifactStore.d.ts.map