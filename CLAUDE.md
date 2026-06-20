# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Context Bridge** is a personal AI context hub that unifies chat history, project context, preferences, and decisions from multiple AI platforms (ChatGPT, Claude, Gemini, Codex) into a structured, searchable layer. The goal is to make historical conversations reusable context assets that agents can directly consume.

**Status**: Pre-development phase — only planning documents exist in `guide/`.

## Core Principles

- **Local-first**: All data stored locally by default; cloud sync is optional
- **Raw + Structured separation**: Original chat data preserved separately from derived summaries/memories
- **Agent-oriented**: API/MCP interfaces designed for programmatic consumption, not just human UI
- **Platform adapters independent**: Each platform parser is a standalone module

## Architecture

```
Browser Extension → Ingestion → Parser/Adapter → Normalizer → Extractor → Storage → Service Layer (API/CLI/MCP)
```

**Monorepo structure** (not yet created):
- `apps/`: desktop, web, extension, mcp-server, cli
- `packages/`: core, parsers, extractor, storage, search, shared

**Data model** (5 entities):
- `Conversation`: chat session with platform, title, summary, tags
- `Message`: individual messages with role, content, blocks, attachments
- `Memory`: extracted preferences, skills, workflows, decisions (with confidence scores)
- `Project`: identified projects linking related conversations and artifacts
- `Artifact`: files/images linked to projects

**Storage**: SQLite (local) with three layers — Raw, Normalized, Derived

## Development Phases

| Phase | Focus | Key Deliverables |
|-------|-------|------------------|
| 0 | Product Validation | PRD, architecture decisions |
| 1 | Core Foundation | Monorepo, DB schema, storage layer, API skeleton |
| 2 | Data Ingestion | Chrome extension, ChatGPT/Claude adapters, file import, Playwright fallback |
| 3 | Memory Engine | Summary, memory extraction, project detection, tagging |
| 4 | Search & MCP | Full-text/semantic search, MCP server, CLI, local API |
| 5 | Cloud & Commercialization | Cloud sync, accounts, encryption, team spaces, subscriptions |

## MVP Acceptance Criteria

1. Import at least one platform's chat export
2. Local persistence of conversations and messages
3. Keyword search across history
4. Auto-generate summaries and basic memories
5. Expose context via local API or MCP for external agents

## Key Technical Decisions

- **SQLite** for local storage (lightweight, easy deployment, desktop-friendly)
- **Manifest V3** for browser extension
- **Playwright** as fallback data extraction (not primary method)
- Platform adapters: `chatgpt_parser`, `claude_parser`, `gemini_parser`, `codex_parser`

## Planned API Endpoints

```
GET  /health
POST /import
GET  /conversations, /conversations/:id
GET  /projects, /projects/:id
GET  /memory
GET  /search?q=...
POST /reindex, /export
```

## Planned MCP Tools

- `search_conversations`
- `get_conversation`
- `search_memory`
- `list_projects`
- `get_project_summary`
- `get_context_pack`

## Engineering Constraints

- Module boundaries must be clear; single responsibility per module
- All import failures traceable; parse failures preserve raw input
- Retry support; skip bad files and continue import
- Logging: import, parse, index, MCP calls, errors
- No default cloud upload of sensitive conversations
