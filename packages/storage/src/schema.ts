export const CREATE_CONVERSATIONS_TABLE = `
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  source_uri TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  summary TEXT,
  raw_status TEXT NOT NULL DEFAULT 'pending'
)`

export const CREATE_MESSAGES_TABLE = `
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  blocks TEXT NOT NULL DEFAULT '[]',
  attachments TEXT NOT NULL DEFAULT '[]',
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
)`

export const CREATE_MEMORIES_TABLE = `
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  source_conversations TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
)`

export const CREATE_PROJECTS_TABLE = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  related_conversations TEXT NOT NULL DEFAULT '[]',
  artifacts TEXT NOT NULL DEFAULT '[]'
)`

export const CREATE_ARTIFACTS_TABLE = `
CREATE TABLE IF NOT EXISTS artifacts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  source TEXT,
  linked_project TEXT,
  file_path TEXT,
  FOREIGN KEY (linked_project) REFERENCES projects(id) ON DELETE SET NULL
)`

export const CREATE_IMPORT_TASKS_TABLE = `
CREATE TABLE IF NOT EXISTS import_tasks (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  total_items INTEGER NOT NULL DEFAULT 0,
  processed_items INTEGER NOT NULL DEFAULT 0,
  failed_items INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
)`

// ==================== Indexes ====================

export const CREATE_INDEXES = [
  // Messages: most frequent query pattern (by conversation)
  `CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id)`,

  // Conversations: platform filtering and recent-sort
  `CREATE INDEX IF NOT EXISTS idx_conversations_platform ON conversations(platform)`,
  `CREATE INDEX IF NOT EXISTS idx_conversations_updated_at ON conversations(updated_at)`,

  // Memories: type filtering and confidence threshold queries
  `CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type)`,
  `CREATE INDEX IF NOT EXISTS idx_memories_confidence ON memories(confidence)`,

  // Import tasks: status polling and platform filtering
  `CREATE INDEX IF NOT EXISTS idx_import_tasks_status ON import_tasks(status)`,
  `CREATE INDEX IF NOT EXISTS idx_import_tasks_platform ON import_tasks(platform)`,

  // Artifacts: project lookup
  `CREATE INDEX IF NOT EXISTS idx_artifacts_linked_project ON artifacts(linked_project)`,
]

export const ALL_CREATE_STATEMENTS = [
  CREATE_CONVERSATIONS_TABLE,
  CREATE_MESSAGES_TABLE,
  CREATE_MEMORIES_TABLE,
  CREATE_PROJECTS_TABLE,
  CREATE_ARTIFACTS_TABLE,
  CREATE_IMPORT_TASKS_TABLE,
  ...CREATE_INDEXES,
]
