export const APP_NAME = 'Context Bridge'
export const APP_VERSION = '0.1.0'
export const DEFAULT_PORT = 3000

export const DB_FILE_NAME = 'context-bridge.db'
export const RAW_TABLE_PREFIX = 'raw_'
export const NORMALIZED_TABLE_PREFIX = 'norm_'

export const MAX_MESSAGE_LENGTH = 100_000
export const MAX_SUMMARY_LENGTH = 2_000
export const MAX_TAGS_PER_CONVERSATION = 20
export const MAX_ATTACHMENTS_PER_MESSAGE = 10

export const CONFIDENCE_THRESHOLD = 0.6

export const SUPPORTED_EXPORT_FORMATS = ['json', 'jsonl', 'html', 'csv'] as const
