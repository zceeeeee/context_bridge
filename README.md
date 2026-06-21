# Context Bridge

> 个人 AI 上下文中枢 —— 统一多平台聊天记录，让历史对话成为可复用的结构化资产

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-blue.svg)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-3.x-green.svg)](https://www.sqlite.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## 目录

- [项目简介](#项目简介)
- [核心功能](#核心功能)
- [架构设计](#架构设计)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [项目结构](#项目结构)
- [API 文档](#api-文档)
- [MCP 工具](#mcp-工具)
- [CLI 命令](#cli-命令)
- [配置说明](#配置说明)
- [开发指南](#开发指南)
- [部署指南](#部署指南)
- [常见问题](#常见问题)
- [路线图](#路线图)
- [贡献指南](#贡献指南)
- [许可证](#许可证)

---

## 项目简介

Context Bridge 解决一个核心问题：**你在 ChatGPT、Claude、Gemini 等平台上的对话历史，换平台就丢失了。**

它将分散在各 AI 平台的聊天记录统一采集、解析、存储，并通过 LLM 提取结构化知识（摘要、记忆、项目关联），最终以 **本地 API / MCP / CLI** 的形式暴露给 Claude Code、Codex CLI 或任何 Agent 调用。

### 核心价值

| 痛点 | 解决方案 |
|------|----------|
| 换 AI 平台丢失上下文 | 统一采集多平台聊天记录 |
| 历史对话只是存档 | 自动提取摘要、记忆、项目关联 |
| 重复解释背景 | Agent 通过 MCP 直接读取上下文 |
| 碎片化信息难以检索 | 全文搜索 + 语义搜索 |

### 典型场景

**场景 A：继续旧项目**
```
你：帮我继续上次那个 ESP32 LED 项目
Claude Code：[通过 MCP 读取上下文]
→ 找到相关会话、引脚设计方案、代码片段、关键决策
→ 直接继续工作，无需重复解释
```

**场景 B：找回偏好**
```
你：帮我写一份英文报告
Claude Code：[通过 MCP 读取记忆]
→ 发现你偏好"简洁学生风格、需要详细步骤、输出 Markdown"
→ 按你的偏好生成报告
```

---

## 核心功能

### 数据采集
- ✅ **浏览器插件实时采集**：安装后自动捕获 ChatGPT/Claude 的每条新消息，零手动操作
- ✅ **历史聊天记录爬取**：一键导入 ChatGPT/Claude 上的所有历史对话（通过平台 API）
- ✅ **文件导入**：支持 `.json`、`.zip`、`.html`、`.jsonl` 格式
- ✅ **平台解析器**：ChatGPT、Claude、Gemini、Codex、通用 JSON
- ✅ **增量导入**：自动去重，跳已导入的会话
- ✅ **批量导入**：支持文件夹递归扫描

### 数据处理
- ✅ **规范化**：统一时间格式（ISO 8601）、角色命名、消息块结构
- ✅ **去重检测**：基于 source_uri 的增量去重
- ✅ **错误容忍**：跳过坏文件，记录错误，继续导入

### 内容理解
- ✅ **自动摘要**：对话级摘要（< 200 字）+ 项目级摘要
- ✅ **记忆提取**：偏好、技能、约束、决策、工作流、项目信息
- ✅ **项目识别**：话题聚类、关键词提取、状态推断
- ✅ **标签生成**：自动标签 + 去重 + 用户覆盖

### 检索服务
- ✅ **全文搜索**：SQLite FTS5，支持高亮和筛选
- ✅ **上下文包**：Token 感知的上下文打包，可直接注入 Agent prompt
- ✅ **本地 API**：RESTful HTTP API
- ✅ **MCP Server**：7 个标准 MCP 工具
- ✅ **CLI 工具**：命令行操作

---

## 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│                      数据采集层                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ 浏览器插件 │  │ 文件导入  │  │ 文件夹导入 │  │ CLI 导入  │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       └──────────────┴──────────────┴──────────────┘        │
└─────────────────────────┬───────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                      解析处理层                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ChatGPT   │  │ Claude   │  │ Gemini   │  │ Generic  │   │
│  │ Parser   │  │ Parser   │  │ Parser   │  │ Parser   │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       └──────────────┴──────────────┴──────────────┘        │
│                          ▼                                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                  Normalizer                           │  │
│  │  时间标准化 | 角色统一 | 消息块结构 | 去重              │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────┬───────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                      理解层 (Memory Engine)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │Summarizer│  │ Memory   │  │ Project  │  │   Tag    │   │
│  │          │  │Extractor │  │Identifier│  │Generator │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       └──────────────┴──────────────┴──────────────┘        │
└─────────────────────────┬───────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                      存储层                                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                    SQLite                             │  │
│  │  conversations | messages | memories | projects       │  │
│  │  artifacts | import_tasks                             │  │
│  │  + FTS5 全文索引                                      │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────┬───────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                      服务层                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │ HTTP API │  │MCP Server│  │   CLI    │                 │
│  └──────────┘  └──────────┘  └──────────┘                 │
└─────────────────────────────────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                      消费者                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │  Claude  │  │  Codex   │  │  脚本    │  │  前端    │   │
│  │  Code    │  │   CLI    │  │          │  │          │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 技术栈

| 层 | 技术 | 说明 |
|---|------|------|
| 包管理 | pnpm | Monorepo workspace (12 个包) |
| 语言 | TypeScript 5.9 | ESM 模块 |
| 前端 | React 18 + Vite | SPA 应用 |
| HTTP 服务 | Hono | 轻量高性能 |
| 数据库 | SQLite + better-sqlite3 | 本地优先，WAL 模式 |
| 全文搜索 | SQLite FTS5 | 内置，无需外部依赖 |
| MCP | @modelcontextprotocol/sdk | Agent 集成 |
| CLI | Commander + chalk | 命令行工具 |
| 浏览器插件 | Manifest V3 | Chrome 扩展，实时采集 |
| LLM 调用 | OpenAI SDK / Anthropic SDK | 摘要和记忆提取 |
| 日志 | pino | 结构化日志 |
| 测试 | Vitest | 单元测试 |

---

## 快速开始

### 前置要求

- Node.js >= 18
- pnpm >= 8

### 安装

```bash
# 克隆项目
git clone <your-repo-url>
cd context_bridge

# 安装依赖
pnpm install

# 编译所有包
pnpm build
```

### 启动服务

```bash
# 方式 1：启动后端服务（推荐）
node apps/server/dist/index.js

# 方式 2：开发模式（自动重启）
pnpm -F @context-bridge/server dev

# 方式 3：同时启动前后端
pnpm dev
```

服务启动后访问：
- **API 服务**：http://localhost:3000
- **健康检查**：http://localhost:3000/health
- **Web 界面**：http://localhost:5173（需单独启动前端）

### 启动 Web 界面

```bash
# 启动前端开发服务器
pnpm -F @context-bridge/web dev

# 浏览器打开 http://localhost:5173
```

Web 界面提供 6 个功能页面：

| 页面 | 功能 |
|------|------|
| **Dashboard** | 系统状态、最近对话、快速操作 |
| **Library** | 对话列表、平台筛选、分页浏览 |
| **Search** | 全文搜索、结果高亮 |
| **Memory** | 记忆列表、类型筛选、置信度过滤 |
| **Projects** | 项目卡片、状态显示 |
| **Import** | 文件拖拽上传 |
| **Settings** | 服务器状态、插件安装指南、MCP 配置 |

### 快速体验

```bash
# 1. 准备测试数据
mkdir -p /tmp/cb-test
cat > /tmp/cb-test/conversations.json << 'EOF'
[
  {
    "title": "ESP32 LED 引脚设计",
    "create_time": 1717574400,
    "mapping": {
      "root": { "id": "root", "children": ["msg1"], "message": null },
      "msg1": {
        "id": "msg1",
        "parent": "root",
        "children": ["msg2"],
        "message": {
          "id": "msg1",
          "author": { "role": "user" },
          "content": { "parts": ["帮我设计 ESP32 的 LED 引脚排布"] },
          "create_time": 1717574400
        }
      },
      "msg2": {
        "id": "msg2",
        "parent": "msg1",
        "children": [],
        "message": {
          "id": "msg2",
          "author": { "role": "assistant" },
          "content": { "parts": ["建议使用 GPIO 2, 4, 5, 12, 13, 14, 15, 16, 17"] },
          "create_time": 1717574500
        }
      }
    }
  }
]
EOF

# 2. 导入数据
curl -X POST http://localhost:3000/import \
  -H "Content-Type: application/json" \
  -d '{"filePath":"/tmp/cb-test/conversations.json"}'

# 3. 建立搜索索引
curl -X POST http://localhost:3000/reindex

# 4. 搜索
curl "http://localhost:3000/search?q=ESP32"
```

---

## 浏览器插件（核心亮点）

Context Bridge 的浏览器插件是数据采集的核心，提供两种模式：

### 模式 1：实时自动采集

安装插件后，**自动生效，零手动操作**：

```
1. 打开 chatgpt.com 或 claude.ai
2. 正常聊天
3. 插件自动捕获每条新消息
4. 每 5 条或 10 秒批量同步到本地服务器
5. 服务器不可用时缓存在本地，恢复后自动重发
```

### 模式 2：历史记录爬取

一键导入平台上**所有**历史对话：

```
1. 打开 chatgpt.com 或 claude.ai
2. 点击浏览器插件图标
3. 点击 "📥 Import All History"
4. 插件通过平台 API 获取所有对话列表
5. 逐条获取完整对话内容
6. 批量导入到 Context Bridge
```

**技术原理**：插件的 Content Script 与页面共享 session cookies，可以直接调用平台的内部 API（如 ChatGPT 的 `/backend-api/conversations`），无需额外认证。

### 安装方法

```bash
# 1. 编译插件（如有修改）
pnpm build

# 2. 打开 Chrome → chrome://extensions/
# 3. 开启"开发者模式"
# 4. 点击"加载已解压的扩展程序"
# 5. 选择 apps/extension 目录
```

### 插件状态面板

点击插件图标查看实时状态：
- **Server**：本地服务器连接状态
- **Auto-capture**：自动采集是否激活
- **Last sync**：最后同步时间
- **Buffered**：待发送的消息数
- **Sync Now**：手动触发同步
- **Import All History**：爬取所有历史对话

---

## 项目结构

```
context_bridge/
├── apps/
│   ├── server/              # HTTP API 服务
│   │   ├── src/
│   │   │   ├── index.ts     # 服务入口
│   │   │   └── routes/      # API 路由
│   │   │       ├── health.ts
│   │   │       ├── import.ts
│   │   │       ├── conversations.ts
│   │   │       ├── extract.ts
│   │   │       ├── search.ts
│   │   │       └── reindex.ts
│   │   └── package.json
│   │
│   ├── web/                 # React 前端（6 个功能页面）
│   │   ├── src/
│   │   │   ├── components/  # UI 组件
│   │   │   │   ├── Layout.tsx
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   ├── SearchBar.tsx
│   │   │   │   ├── SearchResults.tsx
│   │   │   │   ├── ImportProgress.tsx
│   │   │   │   └── ImportHistory.tsx
│   │   │   ├── pages/       # 页面
│   │   │   │   ├── Dashboard.tsx   # 仪表盘（状态+最近对话）
│   │   │   │   ├── Library.tsx     # 对话列表（筛选+分页）
│   │   │   │   ├── Projects.tsx    # 项目卡片网格
│   │   │   │   ├── Memory.tsx      # 记忆列表（类型+置信度）
│   │   │   │   ├── Import.tsx      # 文件拖拽上传
│   │   │   │   ├── Search.tsx      # 全文搜索
│   │   │   │   └── Settings.tsx    # 设置+状态
│   │   │   └── hooks/       # React Hooks
│   │   │       ├── useApi.ts       # 共享 API 客户端
│   │   │       ├── useSearch.ts
│   │   │       ├── useImport.ts
│   │   │       └── useDragDrop.ts
│   │   └── package.json
│   │
│   ├── mcp-server/          # MCP Server
│   │   ├── src/index.ts
│   │   └── package.json
│   │
│   ├── cli/                 # CLI 工具
│   │   ├── src/index.ts
│   │   └── package.json
│   │
│   └── extension/           # 浏览器插件（实时采集 + 历史爬取）
│       ├── manifest.json
│       ├── src/
│       │   ├── popup.html           # 状态面板
│       │   ├── popup.js             # 状态面板逻辑
│       │   ├── background.js        # 消息缓冲、批量同步、离线队列
│       │   ├── content-chatgpt.js   # ChatGPT 实时采集
│       │   ├── content-chatgpt-history.js  # ChatGPT 历史爬取
│       │   ├── content-claude.js    # Claude 实时采集
│       │   ├── content-claude-history.js   # Claude 历史爬取
│       │   ├── options.html         # 设置页面
│       │   ├── options.js           # 设置逻辑
│       │   └── lib/
│       │       ├── api-client.js    # 服务端 API 客户端
│       │       └── storage.js       # chrome.storage 封装
│       └── package.json
│
├── packages/
│   ├── core/                # 核心类型定义
│   │   └── src/
│   │       ├── types.ts     # 接口定义
│   │       ├── constants.ts # 常量
│   │       └── utils.ts     # 工具函数
│   │
│   ├── parsers/             # 解析器
│   │   └── src/
│   │       ├── parsers/
│   │       │   ├── parser-interface.ts
│   │       │   ├── parser-registry.ts
│   │       │   ├── chatgpt-parser.ts
│   │       │   ├── claude-parser.ts
│   │       │   ├── gemini-parser.ts
│   │       │   ├── codex-parser.ts
│   │       │   ├── generic-json-parser.ts
│   │       │   └── html-parser.ts
│   │       ├── importer/
│   │       │   ├── file-importer.ts
│   │       │   └── progress.ts
│   │       └── normalizer.ts
│   │
│   ├── extractor/           # 理解层
│   │   └── src/
│   │       ├── llm/
│   │       │   ├── client.ts
│   │       │   ├── openai-client.ts
│   │       │   ├── anthropic-client.ts
│   │       │   ├── factory.ts
│   │       │   └── prompts.ts
│   │       ├── summarizer.ts
│   │       ├── memory-extractor.ts
│   │       ├── project-identifier.ts
│   │       ├── tag-generator.ts
│   │       └── pipeline.ts
│   │
│   ├── storage/             # 存储层
│   │   └── src/
│   │       ├── database.ts
│   │       ├── schema.ts
│   │       ├── migration.ts
│   │       └── stores/
│   │           ├── ConversationStore.ts
│   │           ├── MessageStore.ts
│   │           ├── MemoryStore.ts
│   │           ├── ProjectStore.ts
│   │           ├── ArtifactStore.ts
│   │           └── ImportTaskStore.ts
│   │
│   ├── search/              # 搜索引擎
│   │   └── src/
│   │       ├── fts.ts
│   │       └── context-pack.ts
│   │
│   └── shared/              # 共享工具
│       └── src/index.ts
│
├── guide/                   # 开发文档
│   ├── context-bridge-development-guide.md
│   ├── DEVELOPMENT_PLAN.md
│   └── Phase-*.md
│
├── tests/                   # 测试
├── scripts/                 # 脚本
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .eslintrc.js
└── .prettierrc
```

---

## API 文档

### 基础信息

- **Base URL**：`http://localhost:3000`
- **Content-Type**：`application/json`
- **认证**：无（本地服务）

### 端点列表

#### 健康检查

```http
GET /health
```

**响应**：
```json
{
  "status": "ok",
  "version": "0.1.0",
  "timestamp": "2026-06-11T18:33:18.499Z"
}
```

#### 导入数据（文件路径）

```http
POST /import
Content-Type: application/json

{
  "filePath": "/path/to/conversations.json",
  "platform": "chatgpt"  // 可选，默认自动检测
}
```

**响应**：
```json
{
  "taskId": "a5b9651e-415f-4351-a8f6-fa9eaf04b1f9"
}
```

#### 上传文件

```http
POST /upload
Content-Type: multipart/form-data

file: <文件>
platform: chatgpt  // 可选
```

**响应**：
```json
{
  "taskId": "a5b9651e-..."
}
```

#### 批量导入（浏览器插件专用）

```http
POST /conversations/bulk
Content-Type: application/json

{
  "conversations": [
    {
      "platform": "chatgpt",
      "title": "ESP32 LED 引脚设计",
      "url": "https://chatgpt.com/c/abc123",
      "messages": [
        { "role": "user", "content": "帮我设计 ESP32 的 LED 引脚排布" },
        { "role": "assistant", "content": "建议使用 GPIO 2, 4, 5, 12, 13, 14, 15, 16, 17" }
      ]
    }
  ]
}
```

**响应**：
```json
{
  "imported": 1,
  "skipped": 0
}
```

#### 查询导入状态

```http
GET /import/:taskId
```

**响应**：
```json
{
  "id": "a5b9651e-...",
  "platform": "chatgpt",
  "status": "completed",
  "source": "/path/to/file.json",
  "totalItems": 2,
  "processedItems": 2,
  "failedItems": 0,
  "errors": [],
  "startedAt": "2026-06-11T18:37:04.621Z",
  "completedAt": "2026-06-11T18:37:04.629Z"
}
```

#### 查询会话列表

```http
GET /conversations?limit=20&offset=0&platform=chatgpt
```

**参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| limit | number | 每页数量，默认 20 |
| offset | number | 偏移量，默认 0 |
| platform | string | 筛选平台 |

**响应**：
```json
{
  "data": [
    {
      "id": "f5272d3c-...",
      "platform": "chatgpt",
      "title": "ESP32 LED 引脚设计",
      "tags": ["hardware"],
      "messageCount": 5,
      "createdAt": "2026-06-11T18:37:04.629Z"
    }
  ],
  "total": 42,
  "limit": 20,
  "offset": 0
}
```

#### 查询会话详情

```http
GET /conversations/:id?includeMessages=true
```

**响应**：
```json
{
  "id": "f5272d3c-...",
  "platform": "chatgpt",
  "title": "ESP32 LED 引脚设计",
  "tags": [],
  "summary": "讨论了 ESP32 的 GPIO 引脚排布方案",
  "messages": [
    {
      "id": "37c99486-...",
      "role": "user",
      "content": "帮我设计 ESP32 的 LED 引脚排布",
      "blocks": [...],
      "createdAt": "2026-06-11T18:37:04.629Z"
    }
  ]
}
```

#### 搜索

```http
GET /search?q=ESP32&type=all&platform=chatgpt&limit=20
```

**参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| q | string | 搜索关键词（必填） |
| type | string | 类型：all / conversations / messages / memories |
| platform | string | 筛选平台 |
| limit | number | 每页数量 |

**响应**：
```json
{
  "query": "ESP32",
  "type": "all",
  "conversations": [
    {
      "id": "d3cd948d-...",
      "title": "ESP32 LED 引脚设计",
      "platform": "chatgpt",
      "rank": -9.24e-7,
      "snippet": "<mark>ESP32</mark> LED 引脚设计"
    }
  ],
  "messages": [
    {
      "id": "e49bca66-...",
      "conversationId": "4ab1da0f-...",
      "role": "user",
      "content": "帮我设计 <mark>ESP32</mark> 的 LED 引脚排布方案",
      "rank": -1.23e-6,
      "snippet": "..."
    }
  ],
  "memories": []
}
```

#### 重建索引

```http
POST /reindex
```

**响应**：
```json
{
  "status": "ok",
  "conversations": 4,
  "messages": 3,
  "memories": 0,
  "timestamp": "2026-06-11T18:39:43.730Z"
}
```

#### 触发内容提取

```http
POST /extract/:conversationId
```

**响应**：
```json
{
  "status": "completed",
  "conversationId": "f5272d3c-...",
  "result": {
    "summary": "...",
    "memories": [...],
    "project": {...},
    "tags": [...]
  }
}
```

#### 批量提取

```http
POST /extract/batch
Content-Type: application/json

{
  "conversationIds": ["id1", "id2", "id3"]
}
```

#### 查询提取状态

```http
GET /extract/status/:taskId
```

#### 查询记忆

```http
GET /extract/memory?type=preference&minConfidence=0.7&limit=20
```

**参数**：
| 参数 | 类型 | 说明 |
|------|------|------|
| type | string | 记忆类型：preference / skill / workflow / constraint / decision / project |
| minConfidence | number | 最小置信度 0-1 |
| limit | number | 每页数量 |

#### 查询记忆详情

```http
GET /extract/memory/:id
```

---

## MCP 工具

Context Bridge 提供 7 个 MCP 工具，供 Claude Code 等 Agent 调用。

### 配置

在 Claude Code 的 MCP 配置中添加：

```json
{
  "mcpServers": {
    "context-bridge": {
      "command": "node",
      "args": ["D:\\项目\\context_bridge\\apps\\mcp-server\\dist\\index.js"]
    }
  }
}
```

### 工具列表

#### search_conversations

搜索历史对话。

```json
{
  "query": "ESP32",
  "platform": "chatgpt",  // 可选
  "limit": 10             // 可选
}
```

#### get_conversation

获取对话详情。

```json
{
  "conversationId": "f5272d3c-...",
  "includeMessages": true  // 可选
}
```

#### search_memory

搜索提取的记忆。

```json
{
  "query": "写作风格",
  "type": "preference",    // 可选
  "minConfidence": 0.7     // 可选
}
```

#### list_projects

列出所有项目。

```json
{
  "status": "active"  // 可选：active / archived
}
```

#### get_project_summary

获取项目摘要。

```json
{
  "projectId": "proj_001"
}
```

#### get_context_pack

生成上下文包（Token 感知）。

```json
{
  "query": "ESP32 LED 项目",
  "maxTokens": 4000  // 可选
}
```

**返回**：结构化上下文包，可直接注入 Agent prompt。

#### reprocess_conversation

重新执行提取流水线（摘要、记忆、标签）。

```json
{
  "id": "f5272d3c-..."
}
```

**返回**：提取结果，包含 summary、memoryCount、tagCount、errors。

---

## CLI 命令

### 安装

```bash
pnpm -F @context-bridge/cli build
```

### 使用

```bash
# 导入文件
contextbridge import ./conversations.json

# 搜索
contextbridge search "ESP32"
contextbridge search "TypeScript" --platform chatgpt --limit 5

# 查看项目
contextbridge project                    # 列出所有项目
contextbridge project "ESP32 LED Matrix" # 查看项目详情

# 记忆管理
contextbridge memory list                # 列出所有记忆
contextbridge memory list --type preference  # 按类型筛选
contextbridge memory export              # 导出为 memory.md
contextbridge memory export --format json    # 导出为 JSON

# 启动服务
contextbridge serve                      # 默认端口 3000
contextbridge serve --port 8080          # 指定端口
```

### 输出格式

```bash
# 默认表格格式
contextbridge search "ESP32"

# JSON 格式
contextbridge search "ESP32" --json

# Markdown 格式
contextbridge memory export --format md
```

---

## 配置说明

### 环境变量

创建 `.env` 文件：

```env
# 服务配置
PORT=3000
HOST=localhost

# 数据库
DB_PATH=./data/context-bridge.db

# LLM 配置（用于摘要和记忆提取）
LLM_PROVIDER=openai          # openai / anthropic / local
OPENAI_API_KEY=sk-xxx
OPENAI_MODEL=gpt-4o-mini
ANTHROPIC_API_KEY=sk-ant-xxx
ANTHROPIC_MODEL=claude-3-haiku-20240307

# 搜索
FTS_ENABLED=true

# 日志
LOG_LEVEL=info               # debug / info / warn / error
```

### 数据库配置

默认使用 SQLite，数据库文件位于 `./data/context-bridge.db`。

**数据库表**：
| 表名 | 说明 |
|------|------|
| conversations | 会话记录 |
| messages | 消息内容 |
| memories | 提取的记忆 |
| projects | 项目信息 |
| artifacts | 关联文件 |
| import_tasks | 导入任务 |

**数据分层**：
- **Raw Layer**：原始导入文件
- **Normalized Layer**：统一后的结构化数据
- **Derived Layer**：摘要、记忆、项目、索引

### 浏览器插件配置

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择 `apps/extension` 目录

**权限说明**：
- `activeTab`：读取当前标签页内容
- `storage`：存储同步状态
- `http://localhost:*/*`：与本地服务通信

---

## 开发指南

### 开发环境

```bash
# 安装依赖
pnpm install

# 启动所有服务（开发模式）
pnpm dev

# 单独启动后端
pnpm -F @context-bridge/server dev

# 单独启动前端
pnpm -F @context-bridge/web dev
```

### 添加新的解析器

1. 在 `packages/parsers/src/parsers/` 创建新文件：

```typescript
import type { Parser, ParsedConversation } from './parser-interface.js'

export class MyPlatformParser implements Parser {
  readonly platform = 'myplatform'

  canParse(data: string | object): boolean {
    // 检测是否能解析此数据
    return true
  }

  parse(data: string | object): ParsedConversation[] {
    // 解析逻辑
    return []
  }
}
```

2. 在 `parser-registry.ts` 注册：

```typescript
import { MyPlatformParser } from './my-platform-parser.js'

static createDefault(): ParserRegistry {
  const registry = new ParserRegistry()
  registry.register(new ChatGPTParser())
  registry.register(new ClaudeParser())
  registry.register(new MyPlatformParser())  // 添加
  // ...
}
```

### 添加新的 MCP 工具

在 `apps/mcp-server/src/index.ts` 添加：

```typescript
server.tool(
  'my_tool',
  'Tool description',
  {
    param1: z.string().describe('Parameter description'),
  },
  async ({ param1 }) => {
    // 实现逻辑
    return { content: [{ type: 'text', text: 'result' }] }
  }
)
```

### 运行测试

```bash
# 运行所有测试
pnpm test

# 运行特定包的测试
pnpm -F @context-bridge/storage test

# 运行集成测试
pnpm test:integration
```

### 代码规范

```bash
# 检查代码规范
pnpm lint

# 自动修复
pnpm lint:fix

# 格式化代码
pnpm format
```

---

## 部署指南

### 本地部署（推荐）

```bash
# 编译
pnpm build

# 启动服务
node apps/server/dist/index.js

# 后台运行（使用 pm2）
pm2 start apps/server/dist/index.js --name context-bridge
```

### Docker 部署

```dockerfile
FROM node:18-slim

RUN npm install -g pnpm

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/ ./apps/
COPY packages/ ./packages/

RUN pnpm install --prod
RUN pnpm build

EXPOSE 3000

CMD ["node", "apps/server/dist/index.js"]
```

```bash
docker build -t context-bridge .
docker run -p 3000:3000 -v ./data:/app/data context-bridge
```

### 系统服务（systemd）

创建 `/etc/systemd/system/context-bridge.service`：

```ini
[Unit]
Description=Context Bridge Server
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/context_bridge
ExecStart=/usr/bin/node apps/server/dist/index.js
Restart=on-failure
Environment=PORT=3000
Environment=DB_PATH=/var/lib/context-bridge/context-bridge.db

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable context-bridge
sudo systemctl start context-bridge
```

---

## 常见问题

### Q: 导入失败怎么办？

A: 检查以下几点：
1. 文件路径是否正确
2. 文件格式是否支持（.json / .zip / .html / .jsonl）
3. 文件内容是否是有效的 JSON
4. 查看服务器日志获取详细错误信息

### Q: 搜索没有结果？

A: 导入数据后需要先建立索引：
```bash
curl -X POST http://localhost:3000/reindex
```

### Q: 浏览器插件无法自动采集？

A: 检查以下几点：
1. 确保本地服务已启动（`node apps/server/dist/index.js`）
2. 插件 popup 中 Server 状态应显示 "Connected"
3. 确保在 chatgpt.com 或 claude.ai 页面上
4. 刷新页面后等待几秒钟让插件初始化

### Q: 历史记录爬取很慢？

A: 历史爬取需要逐条获取对话详情，每次请求间隔 200-500ms 以避免触发平台限流。100 条对话大约需要 1-2 分钟。这是正常行为。

### Q: 插件显示 "Offline" 状态？

A: 这表示本地服务器不可达。插件会自动将采集的数据缓存在本地队列中（最多 100 条），服务器恢复后会自动重发。每 30 秒检查一次服务器状态。

### Q: 如何使用中文路径？

A: 当前版本对中文路径支持有限，建议：
1. 使用英文路径
2. 或将文件复制到英文路径下再导入

### Q: LLM API 调用失败？

A: 检查以下几点：
1. API Key 是否正确配置
2. 网络是否能访问 API 服务
3. 是否有 API 额度

### Q: 如何备份数据？

A: SQLite 数据库文件位于 `./data/context-bridge.db`，直接复制此文件即可备份。

### Q: 浏览器插件无法连接？

A: 确保：
1. 本地服务已启动
2. 插件配置的服务地址正确（默认 `http://localhost:3000`）
3. 没有 CORS 问题

---

## 路线图

### 已完成 ✅

- [x] Monorepo 项目结构（12 个 workspace 包）
- [x] 核心类型定义（Conversation, Message, Memory, Project, Artifact, ImportTask）
- [x] SQLite 数据库存储（WAL 模式，版本化迁移）
- [x] ChatGPT / Claude / Gemini / Codex 解析器
- [x] 文件导入（JSON / ZIP / HTML / JSONL）
- [x] 文件上传端点（POST /upload，50MB 限制）
- [x] 全文搜索（FTS5）
- [x] HTTP API 服务（14 个端点）
- [x] MCP Server（7 个工具）
- [x] CLI 工具（6 个命令）
- [x] Web 前端（7 个功能页面：Dashboard, Library, Search, Memory, Projects, Import, Settings）
- [x] 浏览器插件实时自动采集（MutationObserver + 批量同步）
- [x] 浏览器插件历史记录爬取（通过平台 API 批量导入）
- [x] 自动摘要和记忆提取（LLM 驱动，带重试机制）
- [x] 结构化日志（pino）
- [x] 单元测试（Vitest，56 个测试用例，9 个测试文件）
- [x] 路径安全防护（safeResolve + null-byte 检测）
- [x] 离线缓冲（服务器不可用时自动缓存，恢复后重发）
- [x] 请求 ID 中间件（X-Request-Id 头）

### 进行中 🚧

- [ ] 语义搜索（向量索引）
- [ ] 更多测试覆盖

### 计划中 📋

- [ ] 云端同步
- [ ] 多设备支持
- [ ] 加密备份
- [ ] 项目图谱可视化
- [ ] 团队协作
- [ ] 更多平台支持（Gemini、Codex 浏览器插件）
- [ ] Playwright 网页抓取（兜底方案）

---

## 贡献指南

欢迎贡献代码、报告问题或提出建议！

### 贡献流程

1. Fork 项目
2. 创建功能分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送分支：`git push origin feature/amazing-feature`
5. 创建 Pull Request

### 开发规范

- 使用 TypeScript 严格模式
- 遵循 ESLint + Prettier 规范
- 编写测试用例
- 更新文档

### 报告问题

使用 GitHub Issues 报告问题，请包含：
- 问题描述
- 复现步骤
- 预期行为
- 实际行为
- 环境信息

---

## 许可证

本项目采用 [MIT License](LICENSE) 开源许可证。

---

## 致谢

感谢以下开源项目：
- [Hono](https://hono.dev/) - 轻量高性能 Web 框架
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) - SQLite 绑定
- [Model Context Protocol](https://modelcontextprotocol.io/) - Agent 集成协议
- [Vite](https://vitejs.dev/) - 前端构建工具
- [React](https://react.dev/) - UI 框架

---

## 联系方式

- 项目主页：[GitHub](https://github.com/your-username/context-bridge)
- 问题反馈：[Issues](https://github.com/your-username/context-bridge/issues)
- 邮箱：your-email@example.com

---

<p align="center">
  如果这个项目对你有帮助，请给一个 ⭐ Star 支持一下！
</p>
