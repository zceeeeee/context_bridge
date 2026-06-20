# Context Bridge 开发报告

## 1. 项目概述

Context Bridge 是一个本地优先的 AI 上下文聚合平台，旨在将多个 AI 平台（ChatGPT、Claude、Gemini、Codex）的聊天记录、项目上下文、偏好设置和决策统一为结构化的、可搜索的数据层，供外部 Agent 直接消费。

**技术栈**: TypeScript, SQLite (better-sqlite3), Hono, Vite, MCP SDK, pnpm monorepo

**当前阶段**: Phase 1 完成（核心基础）, MVP 已达成

## 2. 已完成模块列表

共 10 个核心模块，全部编译通过（100%）。

### packages（5 个）

| 模块 | 路径 | 职责 |
|------|------|------|
| core | `packages/core` | 共享类型定义和接口 |
| storage | `packages/storage` | SQLite 数据库、Schema、各实体 Store |
| parsers | `packages/parsers` | 文件导入器、平台解析器（ChatGPT 等） |
| extractor | `packages/extractor` | 摘要生成、记忆提取、标签生成、项目识别 |
| search | `packages/search` | FTS5 全文搜索引擎 |

### apps（5 个）

| 模块 | 路径 | 职责 |
|------|------|------|
| server | `apps/server` | Hono HTTP API 服务 |
| web | `apps/web` | Vite 前端 Web 应用 |
| mcp-server | `apps/mcp-server` | MCP Server，暴露 6 个工具 |
| cli | `apps/cli` | 命令行接口 |
| extension | `apps/extension` | Chrome 浏览器扩展（纯 JS） |

附加模块 `packages/shared` 已存在且编译通过，但当前为空壳（未导出任何内容）。

## 3. 验收结果汇总

### 3.1 模块编译验收

全部 10 个模块均存在且编译通过，通过率 10/10 (100%)。`pnpm build` 在 monorepo 中按依赖拓扑顺序执行，所有 workspace 引用均正确解析。

### 3.2 MVP 验收标准（5/5 通过）

| # | 验收标准 | 状态 | 关键实现 |
|---|----------|------|----------|
| 1 | 可以导入一份聊天导出文件 | PASS | `FileImporter` + `ChatGPTParser` + `POST /import` 异步导入 |
| 2 | 可以本地保存会话和消息 | PASS | SQLite (better-sqlite3, WAL 模式) + `ConversationStore` / `MessageStore` |
| 3 | 可以搜索历史内容 | PASS | FTS5 虚拟表（conversations/messages/memories）+ `GET /search?q=` |
| 4 | 可以生成摘要和基础 memory | PASS | `Summarizer`（滑动窗口）+ `MemoryExtractor`（LLM 驱动，带置信度过滤）|
| 5 | 可以通过本地接口或 MCP 读取上下文 | PASS | Hono HTTP API + MCP Server（6 个工具全部实现）|

**MVP 已达成。**

## 4. 已知问题和待修复项

### P0 — 必须立即修复

| 问题 | 位置 | 说明 |
|------|------|------|
| 路径穿越漏洞 | `apps/server/src/routes/import.ts:28-61` | `POST /import` 的 `filePath` 参数未做路径校验，攻击者可读取服务器任意文件 |
| ConversationStore.update 覆盖已有字段 | `packages/storage/src/stores/ConversationStore.ts:97-109` | `sourceUri` 和 `raw_status` 在未传入时被重置为 null/'pending'，丢失已有数据 |

### P1 — 应尽快修复

| 问题 | 位置 | 说明 |
|------|------|------|
| @types/node 版本不存在 | `packages/core/package.json` | 声明 `^25.9.2`，当前最高版本为 22.x，`pnpm install` 会解析失败 |
| 批量提取状态硬编码 | `apps/server/src/routes/extract.ts:88` | 两个分支均返回 `'completed'`，无法区分成功/失败/部分成功 |
| ImportTask 类型与数据库 Schema 不匹配 | `packages/storage/src/stores/ImportTaskStore.ts:130-146` | 数据库缺少 `totalItems`/`processedItems`/`failedItems`/`errors` 列，端点始终返回零值计数 |

### P2 — 计划修复

| 问题 | 位置 | 说明 |
|------|------|------|
| 静默吞没错误 | `parser-registry.ts`, `fts.ts` | 解析器失败和 FTS 搜索异常被空 catch 块吞没，无日志输出 |
| 批量任务内存泄漏 | `apps/server/src/routes/extract.ts`, `import.ts` | `batchTasks` / `runningTasks` Map 只增不减，已完成任务未清理 |
| 缺少 .env.example | 项目根目录 | `LLM_PROVIDER`、`OPENAI_API_KEY` 等环境变量无文档说明 |
| @types/better-sqlite3 版本不一致 | `packages/search` vs `packages/storage` | 分别声明 `^7.6.0` 和 `^7.6.13`，应统一 |
| extension validate 脚本缺失 | `apps/extension/package.json` | `validate` script 指向不存在的 `scripts/validate-manifest.js` |

### P3 — 低优先级

| 问题 | 位置 | 说明 |
|------|------|------|
| 无结构化日志 | 全项目 | 66 处 `console.log/error/warn`，无日志级别、时间戳、请求关联 ID |
| 零测试覆盖 | 全项目 | 无 `*.test.ts`、`*.spec.ts` 或 `__tests__/` 目录 |
| Web 导入为模拟实现 | `apps/web/src/hooks/useImport.ts:101-148` | 使用 `setTimeout` 模拟，未对接后端 `POST /import` API |
| getByTag 性能问题 | `packages/storage/src/stores/ConversationStore.ts:79-84` | 全表查询后 JS 过滤，O(n) 复杂度 |
| ProjectStore 缺少时间戳 | `packages/storage/src/stores/ProjectStore.ts:109-122` | `createdAt`/`updatedAt` 硬编码为空字符串，表中无对应列 |
| ArtifactStore 字段映射混乱 | `packages/storage/src/stores/ArtifactStore.ts:103-115` | `size` 始终为 0，`createdAt` 始终为空，表结构与接口不匹配 |
| shared 包为空壳 | `packages/shared` | `index.ts` 无导出，增加构建时间但无实际功能 |

## 5. 后续改进建议

### 安全加固
- 为 `POST /import` 添加路径白名单校验，限制 `filePath` 在允许的目录范围内
- 将 CORS 配置锁定为 `localhost` 来源
- 添加基础 API 认证机制（至少在非本地部署场景下）

### 代码质量
- 引入结构化日志框架（推荐 `pino`），统一日志级别和格式，添加请求关联 ID
- 修复所有 P0/P1 级别的 Bug
- 补充单元测试和集成测试，优先覆盖存储层和解析器

### 架构完善
- 设计批量任务清理机制（定时清理或 TTL 过期）
- 统一 Schema 与 TypeScript 接口的字段映射，消除硬编码默认值
- 补充 `.env.example` 和开发环境配置文档

### 功能补全
- 将 Web 端导入功能对接真实后端 API
- 为 `packages/shared` 填充实际共享逻辑或移除该包
- 完善 Chrome 扩展的构建和验证流程

## 6. 技术债务清单

| 债务项 | 影响范围 | 建议处理时机 |
|--------|----------|--------------|
| 路径穿越漏洞 | 安全 | 立即 |
| ConversationStore.update 数据覆盖 | 数据完整性 | 立即 |
| @types/node 版本错误 | 构建 | 立即 |
| ImportTask Schema 不匹配 | 功能正确性 | 短期 |
| 批量状态硬编码 | 功能正确性 | 短期 |
| 零测试覆盖 | 可维护性 | 中期 |
| 无结构化日志 | 可观测性 | 中期 |
| 批量任务内存泄漏 | 稳定性 | 中期 |
| Web 导入模拟实现 | 功能完整性 | 中期 |
| 静默错误吞没 | 可调试性 | 中期 |
| Schema/接口字段不一致（Project, Artifact） | 代码质量 | 中期 |
| shared 包空壳 | 构建效率 | 长期 |
| getByTag O(n) 查询 | 性能 | 长期 |
| CORS 全开放 | 安全 | 部署前 |
| 无 API 认证 | 安全 | 部署前 |
