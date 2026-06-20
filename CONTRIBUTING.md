# Contributing to Context Bridge

Thank you for your interest in contributing!

## Development Setup

```bash
# Clone and install
git clone <repo-url>
cd context_bridge
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Start development
pnpm dev
```

## Project Structure

This is a pnpm monorepo with two top-level directories:

- `apps/` — Deployable applications (server, web, mcp-server, cli, extension)
- `packages/` — Shared libraries (core, parsers, extractor, storage, search, shared)

## Development Workflow

1. Create a feature branch from `main`
2. Make your changes
3. Ensure `pnpm build` passes (typecheck + compile)
4. Ensure `pnpm test` passes
5. Submit a Pull Request

## Code Style

- **TypeScript strict mode** — all code must type-check
- **ESM modules** — use `.js` extensions in imports
- **Structured logging** — use `createLogger()` from `@context-bridge/shared`, not `console.log`
- **Path safety** — all user-supplied file paths must go through `safeResolve()` from `@context-bridge/core`

## Testing

Tests use [Vitest](https://vitest.dev/). Run with:

```bash
pnpm test           # single run
pnpm test:watch     # watch mode
```

Test files go in `__tests__/` directories alongside the source:
```
packages/core/__tests__/safePath.test.ts
packages/storage/__tests__/conversation-store.test.ts
```

## Logging

Use structured logging via pino:

```typescript
import { createLogger } from '@context-bridge/shared'
const logger = createLogger('my-module')

logger.info('Something happened')
logger.warn({ key: 'value' }, 'Warning with context')
logger.error({ err }, 'Error occurred')
```

Log levels: `debug`, `info`, `warn`, `error`. Set via `LOG_LEVEL` env var.

## Security

- All file path inputs must be validated with `safeResolve()`
- Never expose raw file system paths to API responses
- CORS should be locked to localhost in production

## Adding a New Platform Parser

1. Create `packages/parsers/src/parsers/my-platform-parser.ts`
2. Implement the `Parser` interface
3. Register in `parser-registry.ts`
4. Add tests in `packages/parsers/__tests__/`

## Adding a New MCP Tool

1. Add the tool in `apps/mcp-server/src/index.ts`
2. Use zod for parameter validation
3. Document the tool in README.md
