# Phase 2: Data Ingestion

**Status: ✅ Complete**

## Completed Features

### Browser Extension (Real-time Auto-capture)
- MutationObserver-based DOM monitoring for ChatGPT, Claude, Gemini, Codex
- Automatic message capture with debouncing (800ms)
- URL change detection for SPA navigation
- Batch sending to local server (5 messages or 10 seconds)
- Offline buffering with automatic retry (30 second intervals)
- Status panel showing sync state, buffer size, last sync time

### Browser Extension (History Scraping)
- One-click import of all historical conversations
- ChatGPT: Uses /backend-api/conversations API
- Claude: Uses /api/organizations/{org}/chat_conversations API
- Pagination support for large conversation histories
- Rate limiting (200-500ms between requests)
- Progress reporting during import

### File Import
- Supported formats: .json, .jsonl, .zip, .html, .htm
- File upload endpoint (POST /upload) with 50MB limit
- File path import (POST /import) with path safety validation
- Bulk import endpoint (POST /conversations/bulk) for extension

### Platform Parsers
- ChatGPT parser (mapping tree structure)
- Claude parser (chat_messages array)
- Gemini parser
- Codex parser
- Generic JSON parser (fallback)
- HTML parser (shared pages)

### Incremental Import
- Source URI-based deduplication
- Force re-import option
- Skip existing conversations
