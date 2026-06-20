# Context Bridge 开发计划

> 基于 `guide/` 文档整理，按阶段拆分到可直接执行的任务。

---

## 阶段总览

| 阶段 | 名称 | 前置依赖 | 预计周期 |
|------|------|---------|---------|
| Phase 0 | 项目骨架 | 无 | 1-2 天 |
| Phase 1 | 数据层 | Phase 0 | 3-5 天 |
| Phase 2 | 数据接入 | Phase 1 | 5-7 天 |
| Phase 3 | 理解层 | Phase 1 | 3-5 天 |
| Phase 4 | 检索与服务 | Phase 1 | 3-5 天 |
| Phase 5 | 浏览器插件 | Phase 2 | 5-7 天 |

Phase 2/3/4 可并行开发（依赖 Phase 1 但互不依赖）。

---

## Phase 0：项目骨架

### 目标
创建可运行的项目骨架，跑通本地服务。

### 任务清单

#### 0.1 Monorepo 初始化
- [ ] 选择包管理器（pnpm recommended）
- [ ] 创建 `pnpm-workspace.yaml`
- [ ] 创建目录结构：
  ```
  apps/
    web/          # 前端（React/Vue/Svelte 待定）
    mcp-server/   # MCP Server
    cli/          # CLI 工具
    extension/    # 浏览器插件
  packages/
    core/         # 核心类型定义、常量、工具函数
    parsers/      # 平台解析器
    extractor/    # 内容理解（摘要、记忆、项目识别）
    storage/      # 数据库访问层
    search/       # 搜索引擎
  ```
- [ ] 配置 TypeScript（`tsconfig.base.json` + 各包继承）
- [ ] 配置 ESLint + Prettier
- [ ] 配置 `.gitignore`

#### 0.2 核心类型定义（`packages/core`）
- [ ] 定义 `Conversation` 接口
- [ ] 定义 `Message` 接口（含 `MessageBlock`）
- [ ] 定义 `Memory` 接口
- [ ] 定义 `Project` 接口
- [ ] 定义 `Artifact` 接口
- [ ] 定义 `ImportTask` 接口（跟踪导入状态）
- [ ] 导出统一 `types.ts`

#### 0.3 本地服务骨架（`apps/web` 或独立 `apps/server`）
- [ ] 选择 HTTP 框架（Fastify / Hono recommended）
- [ ] 创建 `/health` 端点
- [ ] 配置 CORS
- [ ] 配置静态文件服务（前端）
- [ ] 添加请求日志中间件

#### 0.4 前端骨架（`apps/web`）
- [ ] 选择前端框架（React + Vite / SvelteKit 待定）
- [ ] 创建基础布局（侧边栏 + 内容区）
- [ ] 创建路由骨架：
  - `/` → Library 页
  - `/projects` → Projects 页
  - `/memory` → Memory 页
  - `/import` → Import 页
  - `/settings` → Settings 页
- [ ] 侧边栏导航组件

### 验收标准
- `pnpm dev` 能同时启动前后端
- 访问 `/health` 返回 200
- 前端能打开，侧边栏导航可用

---

## Phase 1：数据层

### 目标
完成数据库 schema、存储层、基础导入和解析能力。

### 任务清单

#### 1.1 数据库 Schema（`packages/storage`）
- [ ] 选择数据库方案：SQLite + Drizzle ORM（或 better-sqlite3 + 手写）
- [ ] 创建迁移系统
- [ ] 定义表结构：

```sql
-- conversations
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,        -- chatgpt / claude / gemini / codex / other
  title TEXT,
  created_at TEXT,
  updated_at TEXT,
  source_uri TEXT,
  tags TEXT,                     -- JSON array
  summary TEXT,
  raw_status TEXT DEFAULT 'raw'  -- raw / parsed / normalized / indexed / failed
);

-- messages
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL,            -- user / assistant / system
  content TEXT,
  created_at TEXT,
  blocks TEXT,                   -- JSON array of MessageBlock
  attachments TEXT               -- JSON array
);

-- memories
CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,            -- preference / project / skill / workflow / constraint / decision
  confidence REAL,
  content TEXT NOT NULL,
  source_conversations TEXT,     -- JSON array of conversation IDs
  updated_at TEXT
);

-- projects
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active',  -- active / archived
  related_conversations TEXT,    -- JSON array
  artifacts TEXT                 -- JSON array
);

-- artifacts
CREATE TABLE artifacts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,            -- image / file / code
  name TEXT,
  source TEXT,
  linked_project TEXT REFERENCES projects(id),
  file_path TEXT                 -- 本地存储路径
);

-- import_tasks
CREATE TABLE import_tasks (
  id TEXT PRIMARY KEY,
  platform TEXT,
  source_type TEXT,              -- zip / json / html / url
  source_path TEXT,
  status TEXT DEFAULT 'pending', -- pending / processing / completed / failed
  error_message TEXT,
  created_at TEXT,
  completed_at TEXT
);
```

- [ ] 添加索引（conversation_id, platform, created_at, 全文搜索）
- [ ] 编写迁移脚本

#### 1.2 存储层 API（`packages/storage`）
- [ ] 初始化/获取数据库连接
- [ ] `ConversationStore`: CRUD + 按平台/时间/标签查询
- [ ] `MessageStore`: CRUD + 按 conversation 批量查询
- [ ] `MemoryStore`: CRUD + 按类型查询
- [ ] `ProjectStore`: CRUD + 关联查询
- [ ] `ArtifactStore`: CRUD + 文件路径管理
- [ ] `ImportTaskStore`: 状态管理

#### 1.3 导入器（`packages/parsers`）
- [ ] `FileImporter`: 接收文件路径，识别类型（zip/json/html）
- [ ] ZIP 解压 + 文件扫描
- [ ] JSON 文件读取 + 校验
- [ ] HTML 文件解析
- [ ] 导入任务状态跟踪（pending → processing → completed/failed）
- [ ] 错误处理：跳过坏文件，记录错误，继续导入

#### 1.4 平台解析器（`packages/parsers`）
- [ ] 定义 `Parser` 接口：
  ```typescript
  interface Parser {
    platform: string;
    canParse(file: File): boolean;
    parse(file: File): Promise<ParsedConversation[]>;
  }
  ```
- [ ] `ChatGPTParser`:
  - 解析 ChatGPT 官方导出格式（conversations.json）
  - 提取 title, create_time, mapping 中的 messages
  - 处理嵌套的 message tree 结构
- [ ] `ClaudeParser`:
  - 解析 Claude 导出格式
  - 提取 conversation UUID, title, messages
- [ ] 统一输出格式 `ParsedConversation`

#### 1.5 规范化器（`packages/parsers`）
- [ ] 统一时间格式为 ISO 8601
- [ ] 统一角色命名（user/assistant/system）
- [ ] 统一消息块结构（text/code/image/tool_use/tool_result）
- [ ] 去重检测（基于内容哈希或源 URI）

#### 1.6 本地 API 端点
- [ ] `POST /import` — 接收文件，启动导入任务
- [ ] `GET /import/:id` — 查询导入任务状态
- [ ] `GET /conversations` — 列出会话（支持分页、筛选）
- [ ] `GET /conversations/:id` — 获取会话详情（含消息）
- [ ] `POST /reindex` — 重建索引

### 验收标准
- 能导入一份 ChatGPT 导出的 ZIP 文件
- 数据正确写入 SQLite
- 通过 API 能查到会话和消息列表
- 导入失败的文件不影响其他文件

---

## Phase 2：数据接入扩展

### 目标
支持更多数据源，提高导入鲁棒性。

### 任务清单

#### 2.1 更多解析器
- [ ] `GeminiParser` — 解析 Google Gemini 导出
- [ ] `CodexParser` — 解析 Codex CLI 历史
- [ ] `GenericJSONParser` — 通用 JSON 格式兜底

#### 2.2 导入增强
- [ ] 支持拖拽上传（前端 + API）
- [ ] 支持文件夹批量导入
- [ ] 支持增量导入（检测已存在的会话，跳过或更新）
- [ ] 导入进度回调（WebSocket 或 SSE）

#### 2.3 Playwright 兜底（低优先级）
- [ ] 封装 Playwright 页面抓取
- [ ] 适配 ChatGPT 网页端
- [ ] 适配 Claude 网页端
- [ ] 导出为标准格式后走正常解析流程

### 验收标准
- 支持至少 3 个平台的导入
- 拖拽上传可用
- 增量导入不重复写入

---

## Phase 3：理解层（Memory Engine）

### 目标
从原始对话中提取结构化知识。

### 任务清单

#### 3.1 摘要生成（`packages/extractor`）
- [ ] 选择 LLM 接口（OpenAI / Anthropic / 本地模型）
- [ ] 实现 `Summarizer`:
  - 输入：一组消息
  - 输出：一段摘要（< 200 字）
  - 策略：前 N 条 + 后 N 条 → 摘要
- [ ] 对话级摘要
- [ ] 项目级摘要（聚合多对话）

#### 3.2 记忆抽取
- [ ] 实现 `MemoryExtractor`:
  - 偏好识别（语言偏好、输出格式、风格）
  - 技能识别（用户擅长/不擅长什么）
  - 约束识别（"不要用 XX"、"必须 XX"）
  - 决策识别（"我们决定用 XX 方案"）
- [ ] 输出 `Memory` 对象，带 confidence 分数
- [ ] 关联 source_conversations

#### 3.3 项目识别
- [ ] 基于话题聚类识别项目
- [ ] 关键词/实体提取
- [ ] 项目状态推断（active / archived）
- [ ] 关联相关对话

#### 3.4 标签生成
- [ ] 基于内容自动生成标签
- [ ] 标签去重和合并
- [ ] 支持用户手动覆盖

#### 3.5 处理流水线
- [ ] 创建 `ExtractionPipeline`:
  ```
  Conversation → Summary → Memory → Project → Tags → 更新 DB
  ```
- [ ] 支持批量处理
- [ ] 支持单条重新处理
- [ ] 状态追踪（raw → processing → done）

### 验收标准
- 每条导入的会话自动生成摘要
- 能输出 `memory.json` 或 `memory.md`
- 项目聚类基本合理
- 整个流程可通过 API 触发

---

## Phase 4：检索与服务层

### 目标
提供搜索能力，暴露 MCP 和 CLI 接口。

### 任务清单

#### 4.1 全文搜索（`packages/search`）
- [ ] SQLite FTS5 建立全文索引
- [ ] 实现 `FullTextSearch`:
  - 搜索会话标题和内容
  - 搜索记忆内容
  - 搜索项目描述
- [ ] 支持高亮匹配片段
- [ ] 支持按平台/时间/标签筛选

#### 4.2 语义搜索（可选，低优先级）
- [ ] 集成 Embedding 模型（OpenAI / 本地）
- [ ] 向量索引（SQLite-vec / LanceDB）
- [ ] 语义相似度查询
- [ ] 混合搜索（关键词 + 语义）

#### 4.3 MCP Server（`apps/mcp-server`）
- [ ] 初始化 MCP SDK
- [ ] 实现工具：
  - `search_conversations` — 搜索会话
  - `get_conversation` — 获取会话详情
  - `search_memory` — 搜索记忆
  - `list_projects` — 列出项目
  - `get_project_summary` — 获取项目摘要
  - `get_context_pack` — 生成上下文包（项目+记忆+相关对话）
- [ ] 配置 MCP manifest

#### 4.4 CLI（`apps/cli`）
- [ ] 选择 CLI 框架（Commander / Citty）
- [ ] 实现命令：
  ```
  contextbridge import <file>      # 导入文件
  contextbridge search <query>     # 搜索
  contextbridge project <name>     # 查看项目
  contextbridge memory list        # 列出记忆
  contextbridge memory export      # 导出 memory.md
  contextbridge serve              # 启动本地服务
  ```
- [ ] 输出格式支持（JSON / 表格 / Markdown）

#### 4.5 上下文包生成
- [ ] 实现 `ContextPackBuilder`:
  - 输入：项目名或查询
  - 输出：结构化上下文包（项目摘要 + 关键记忆 + 相关对话片段）
  - 格式：Markdown 或 JSON
- [ ] Token 计数（适配不同模型的上下文窗口）
- [ ] 截断策略（优先保留高相关性内容）

### 验收标准
- `contextbridge search "ESP32"` 能返回相关结果
- Claude Code 通过 MCP 能读取上下文
- 上下文包格式正确，可直接注入 prompt

---

## Phase 5：浏览器插件

### 目标
从网页端直接采集对话数据。

### 任务清单

#### 5.1 插件基础（`apps/extension`）
- [ ] Manifest V3 配置
- [ ] Popup UI（导入按钮、状态显示）
- [ ] Background Service Worker
- [ ] 与本地服务通信（fetch localhost API）

#### 5.2 ChatGPT 采集
- [ ] 注入 Content Script
- [ ] 读取页面 DOM 或拦截 API 响应
- [ ] 提取当前会话数据
- [ ] 提取历史会话列表
- [ ] 推送到本地服务

#### 5.3 Claude 采集
- [ ] 类似 ChatGPT 的采集逻辑
- [ ] 适配 Claude 页面结构

#### 5.4 增量同步
- [ ] 记录上次同步时间
- [ ] 只采集新增/更新的会话
- [ ] 同步状态显示

### 验收标准
- 点击插件按钮可导入当前页面会话
- 可批量导入历史会话
- 本地服务能正确接收和解析

---

## 技术选型建议

| 层 | 推荐方案 | 备选 |
|----|---------|------|
| 包管理 | pnpm | npm workspaces |
| 语言 | TypeScript | - |
| 前端 | React + Vite | SvelteKit, Next.js |
| HTTP 服务 | Hono | Fastify, Express |
| 数据库 | SQLite + better-sqlite3 | Drizzle ORM |
| 全文搜索 | SQLite FTS5 | MiniSearch |
| 语义搜索 | SQLite-vec | LanceDB |
| MCP | @modelcontextprotocol/sdk | - |
| CLI | Citty | Commander |
| 浏览器插件 | Manifest V3 + vanilla JS | Plasmo |
| LLM 调用 | Vercel AI SDK | 直接调 API |

---

## 执行建议

1. **从 Phase 0 开始**，先跑通骨架
2. **Phase 1 是核心**，数据模型定好后后续模块才能开发
3. **Phase 2/3/4 可并行**，分别由不同人/不同时间推进
4. **Phase 5 最独立**，可以最后做
5. **每个 Phase 完成后**：运行、测试、记录问题、再进入下一个

---

## 文件引用

详细设计参见：
- `guide/context-bridge-development-guide.md` — 完整开发指南
- `guide/Phase-0-Product-Validation.md` ~ `Phase-5-Cloud-and-Commercialization.md` — 各阶段详情
