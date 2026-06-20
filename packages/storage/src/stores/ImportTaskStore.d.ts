import type Database from 'better-sqlite3';
import { ImportStatus } from '@context-bridge/core';
import type { ImportTask, Platform } from '@context-bridge/core';
export interface CreateImportTaskInput {
    platform: Platform;
    sourceType: string;
    sourcePath: string;
}
export interface UpdateImportTaskInput {
    status?: ImportStatus;
    errorMessage?: string;
    completedAt?: string;
}
export declare class ImportTaskStore {
    private db;
    constructor(db?: Database.Database);
    create(input: CreateImportTaskInput): ImportTask;
    getById(id: string): ImportTask | null;
    getAll(): ImportTask[];
    getByStatus(status: ImportStatus): ImportTask[];
    getByPlatform(platform: Platform): ImportTask[];
    update(id: string, input: UpdateImportTaskInput): ImportTask | null;
    markRunning(id: string): ImportTask | null;
    markCompleted(id: string): ImportTask | null;
    markFailed(id: string, errorMessage: string): ImportTask | null;
    delete(id: string): boolean;
    count(): number;
    private rowToEntity;
}
//# sourceMappingURL=ImportTaskStore.d.ts.map