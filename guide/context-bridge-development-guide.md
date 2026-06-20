# Context Bridge 项目开发指南

> 版本：v1.0  
> 目标：作为本项目的唯一开发基准文档，供 AI / 人类开发者直接开工实现 MVP。

---

## 1. 项目简介

**Context Bridge** 是一个“个人 AI 上下文中枢”产品，核心目标是把用户在多个 AI 聊天平台中的历史对话、项目背景、偏好、决策和文件，统一接入、标准化、索引，并通过本地 API / CLI / MCP 暴露给 Claude Code、Codex CLI、脚本或其他 Agent 调用。

### 1.1 产品定位
它不是单纯的聊天导出工具，也不是只做搜索的知识库工具，而是一个面向个人的 **AI Context Layer**：

- 采集多平台聊天数据
- 统一成标准数据结构
- 抽取长期记忆和项目上下文
- 提供检索与上下文打包能力
- 供外部 Agent 持续调用

### 1.2 核心价值
- 用户换 AI，不丢上下文
- 历史聊天不只是存档，而是可复用资产
- 能把碎片化聊天变成结构化记忆和项目背景
- Claude、Codex、脚本、Skill 都可以直接读取

---

## 2. 项目原则

### 2.1 本地优先
- 原始聊天内容默认先存本地
- 云端只作为可选同步、备份或索引服务
- 不强制把敏感对话上传到云端

### 2.2 多入口接入
优先支持以下数据接入方式：
1. 浏览器插件
2. 官方导出文件
3. 本地文件导入
4. Playwright / 自动化兜底

### 2.3 原始数据与结构化数据分离
- 原始聊天记录必须保留
- 结构化数据单独生成
- 任意结构化结果都要能追溯回原始来源

### 2.4 面向 Agent
系统最终不是“人看得懂”，而是“Agent 能调用”：
- 搜索
- 获取会话
- 获取项目摘要
- 获取记忆
- 生成上下文包

---

## 3. 最终产品形态

### 3.1 总体结构
```text
浏览器插件
  ↓
本地服务 / 统一数据层
  ↓
本地存储 + 云端同步
  ↓
MCP / CLI / 脚本 / Skills
```

### 3.2 主要角色
- **浏览器插件**：采集和增量同步
- **本地服务**：统一解析、索引、API 暴露
- **本地数据库**：主存储
- **云端存储**：可选备份 / 同步 / 加密副本
- **MCP Server**：供 Claude 等 Agent 调用
- **CLI**：供 Codex CLI、脚本、自动化任务调用

---

## 4. MVP 目标

### 4.1 MVP 必须完成的功能
1. 导入至少一个平台的聊天记录
2. 本地保存会话和消息
3. 支持关键词搜索
4. 自动生成基础摘要和 memory
5. 暴露本地 API 或 MCP 供外部读取

### 4.2 第一阶段不做的功能
- 团队共享
- 复杂权限系统
- 多设备实时协作
- 大型知识图谱可视化
- 复杂工作流编排
- 自定义插件市场

---

## 5. 用户场景

### 5.1 典型场景 A：继续旧项目
用户在 Claude Code 中输入：
> “帮我继续上次那个 ESP32 LED 项目”

系统通过上下文层找回：
- 相关会话
- 之前的引脚设计
- 代码片段
- 关键决策
- 项目摘要

### 5.2 典型场景 B：找回写作风格
用户想写英文报告，系统能找到之前的偏好：
- 简洁学生风格
- 需要详细步骤
- 输出 Markdown
- 语言偏正式但不生硬

### 5.3 典型场景 C：Agent 调用
Codex CLI 或脚本通过统一接口读取：
- 某项目摘要
- 某段历史对话
- 某类记忆
- 某个附件

---

## 6. 需求范围

### 6.1 功能范围
#### 数据采集
- 浏览器插件读取网页端数据
- 导入官方导出文件
- 导入本地 JSON / ZIP / HTML
- 支持后续 Playwright 兜底

#### 数据处理
- 解析不同平台数据格式
- 标准化结构
- 去重
- 标记来源

#### 内容理解
- 摘要
- 主题聚类
- 项目识别
- 长期记忆识别
- 决策识别
- 标签生成

#### 检索
- 关键词检索
- 语义检索
- 项目检索
- 时间检索
- 平台检索

#### 对外服务
- 本地 HTTP API
- CLI
- MCP Server

### 6.2 非功能需求
- 默认本地运行
- 数据可追溯
- 模块化设计
- 易于扩展平台适配器
- 错误可恢复
- 导入失败可重试
- 日志清晰

---

## 7. 推荐架构

```text
[Browser Extension]
    ↓
[Ingestion Layer]
    ↓
[Parser / Adapter Layer]
    ↓
[Normalizer]
    ↓
[Extractor]
    ├── Summary
    ├── Memory
    ├── Project
    └── Decision
    ↓
[Storage Layer]
    ├── SQLite / Local DB
    ├── Full-text Index
    └── Vector Index
    ↓
[Service Layer]
    ├── Local API
    ├── CLI
    └── MCP Server
    ↓
[Claude / Codex / Scripts / Skills]
```

---

## 8. 数据模型设计

> 重点：先定义 schema，再写解析器，再写 UI。

### 8.1 Conversation
```json
{
  "id": "conv_123",
  "platform": "chatgpt",
  "title": "ESP32 LED 引脚排布",
  "created_at": "2026-06-05T06:00:00Z",
  "updated_at": "2026-06-05T06:20:00Z",
  "source_uri": "local_export://...",
  "tags": ["hardware", "esp32"],
  "summary": "讨论了 9 个 LED 的 GPIO 排布方案",
  "raw_status": "parsed"
}
```

字段说明：
- `id`：全局唯一
- `platform`：chatgpt / claude / gemini / codex / other
- `source_uri`：来源定位
- `summary`：自动摘要
- `raw_status`：raw / parsed / normalized / indexed / failed

### 8.2 Message
```json
{
  "id": "msg_001",
  "conversation_id": "conv_123",
  "role": "user",
  "content": "帮我设计引脚排布",
  "created_at": "2026-06-05T06:01:00Z",
  "attachments": [],
  "blocks": [
    {
      "type": "code",
      "language": "text",
      "content": "..."
    }
  ]
}
```

### 8.3 Memory
```json
{
  "id": "mem_001",
  "type": "preference",
  "confidence": 0.92,
  "content": "用户偏好中文回答，但正式文档可用英文",
  "source_conversations": ["conv_123", "conv_456"],
  "updated_at": "2026-06-05T10:00:00Z"
}
```

推荐 memory 类型：
- preference
- project
- skill
- workflow
- constraint
- decision

### 8.4 Project
```json
{
  "id": "proj_001",
  "name": "ESP32 LED Matrix",
  "description": "ESP32 引脚和 RGB LED 排布",
  "status": "active",
  "related_conversations": ["conv_123"],
  "artifacts": ["file_001", "file_002"]
}
```

### 8.5 Artifact
```json
{
  "id": "file_001",
  "type": "image",
  "name": "pin_map.png",
  "source": "user_upload",
  "linked_project": "proj_001"
}
```

---

## 9. 模块拆分

### 9.1 Importer
职责：
- 接收导入请求
- 处理 zip / json / html / 文件夹
- 做文件校验和基础解析
- 记录导入任务状态

### 9.2 Parser / Adapter
每个平台单独一个适配器：
- `chatgpt_parser`
- `claude_parser`
- `gemini_parser`
- `codex_parser`

职责：
- 读取原始格式
- 提取标题、时间、消息、附件
- 识别分页 / 懒加载 / 嵌套结构
- 输出统一中间格式

### 9.3 Normalizer
职责：
- 统一时间格式
- 统一角色命名
- 统一消息块结构
- 标准化附件引用
- 去重和冲突处理

### 9.4 Extractor
职责：
- 生成摘要
- 聚类主题
- 抽取长期记忆
- 提取项目
- 提取关键决策
- 生成标签

### 9.5 Indexer
职责：
- 全文索引
- 语义索引
- 时间索引
- 项目索引

### 9.6 Query Service
职责：
- 搜索会话
- 搜索记忆
- 搜索项目
- 返回上下文包
- 提供给外部 Agent 调用

### 9.7 MCP Server
职责：
- 通过标准工具接口暴露能力
- 给 Claude / 其他支持 MCP 的 Agent 读取上下文

---

## 10. 接入方案

### 10.1 优先顺序
1. 浏览器插件
2. 官方导出文件
3. 本地文件导入
4. Playwright 兜底

### 10.2 浏览器插件要求
- 基于 Manifest V3
- 用户手动触发导入
- 默认只读
- 不上传账号密码
- 不保存登录凭证
- 将数据发给本地服务处理

### 10.3 采集方式优先级
1. 页面已有结构化数据
2. DOM 读取
3. 网络响应拦截
4. 懒加载滚动补全

### 10.4 Playwright 定位
Playwright 仅作为兜底机制，用于：
- 页面改版后临时补抓
- 没有导出接口的平台
- 复杂懒加载页面

---

## 11. 存储设计

### 11.1 本地存储
建议主存储为 SQLite，适合 MVP：
- 轻量
- 易部署
- 支持本地优先
- 方便打包到桌面端

### 11.2 云端存储
建议仅作为可选能力：
- 同步
- 备份
- 加密副本
- 多设备恢复

### 11.3 数据分层
建议分三层：
1. **Raw Layer**：原始导入文件和原始内容
2. **Normalized Layer**：统一后的结构化数据
3. **Derived Layer**：摘要、记忆、项目、索引

---

## 12. API 设计

### 12.1 本地 API
建议至少提供以下接口：

- `GET /health`
- `POST /import`
- `GET /conversations`
- `GET /conversations/:id`
- `GET /projects`
- `GET /projects/:id`
- `GET /memory`
- `GET /search?q=...`
- `POST /reindex`
- `POST /export`

### 12.2 CLI
建议提供命令：

```bash
contextbridge import ./chatgpt_export.zip
contextbridge search "ESP32 LED"
contextbridge project "图像处理课程"
contextbridge memory list
contextbridge export memory.md
contextbridge serve
```

### 12.3 MCP 工具建议
至少实现：
- `search_conversations`
- `get_conversation`
- `search_memory`
- `list_projects`
- `get_project_summary`
- `get_context_pack`

---

## 13. UI 设计

### 13.1 左侧导航
- Import
- Library
- Projects
- Memory
- Settings

### 13.2 Library 页
显示：
- 会话标题
- 平台
- 时间
- 标签
- 摘要
- 状态

### 13.3 Projects 页
显示：
- 项目名称
- 描述
- 相关对话
- 关键决策
- 常用记忆
- 关联文件

### 13.4 Memory 页
显示：
- 偏好
- 技能
- 工作流
- 约束
- 已确认 / 待确认

### 13.5 Detail 页
每条会话展示：
- 原始消息
- 摘要
- 标签
- 关联项目
- 提取记忆
- 导出按钮
- 发送到 Agent 按钮

---

## 14. 开发里程碑

### Phase 0：骨架期
目标：
- 创建项目骨架
- 建立目录结构
- 建立基础配置
- 跑通本地服务

验收：
- 项目能启动
- API health 正常
- 前端能打开

### Phase 1：数据层
目标：
- 完成 schema
- 完成数据库
- 完成导入器
- 完成解析器

验收：
- 能导入一份聊天导出
- 能查到会话和消息

### Phase 2：检索层
目标：
- 完成搜索
- 完成详情页
- 完成基础筛选

验收：
- 能搜索历史对话
- 能按项目查看内容

### Phase 3：理解层
目标：
- 自动摘要
- 记忆抽取
- 项目聚类
- 决策提取

验收：
- 每条会话有摘要
- 能生成 memory.md / memory.json

### Phase 4：Agent 层
目标：
- MCP Server
- CLI
- Context pack 输出

验收：
- Claude / Codex 能读取上下文
- 能通过脚本调用本地服务

### Phase 5：浏览器插件
目标：
- 读取网页端会话
- 推送到本地服务
- 增量同步

验收：
- 点击按钮即可导入当前页面或历史会话

---

## 15. 任务拆分清单

### 任务 1：项目初始化
- 初始化前后端工程
- 配置开发环境
- 增加运行脚本
- 增加环境变量模板

### 任务 2：数据库与 schema
- 定义 Conversation / Message / Memory / Project / Artifact 表
- 添加索引
- 添加迁移脚本

### 任务 3：导入器
- 支持 zip/json/html
- 支持拖拽导入
- 记录导入状态

### 任务 4：解析器
- ChatGPT parser
- Claude parser
- 统一输出格式

### 任务 5：搜索
- 关键词搜索
- 语义搜索接口
- 筛选条件

### 任务 6：记忆抽取
- 摘要
- 偏好识别
- 项目识别
- 决策识别

### 任务 7：MCP Server
- 暴露工具接口
- 返回上下文包
- 支持外部 Agent 调用

### 任务 8：浏览器插件
- 页面读取
- 本地传输
- 导入按钮
- 进度反馈

---

## 16. 工程约束

### 16.1 代码要求
- 模块职责单一
- 平台适配器独立
- 统一类型定义
- 避免所有逻辑堆在一个文件

### 16.2 错误处理
- 所有导入失败必须可追踪
- 解析失败需保留原始输入
- 支持重试
- 支持跳过坏文件继续导入

### 16.3 日志要求
- 导入日志
- 解析日志
- 索引日志
- MCP 调用日志
- 错误日志

### 16.4 安全要求
- 默认本地处理
- 明确云端同步范围
- 允许用户删除数据
- 不默认上传原文

---

## 17. 验收标准

### 17.1 功能验收
- 能导入至少一个平台的数据
- 能本地查询历史会话
- 能自动生成摘要与记忆
- 能导出结构化 JSON / Markdown
- 能通过本地接口或 MCP 被外部读取

### 17.2 工程验收
- 目录结构清晰
- 模块边界明确
- 可扩展新平台适配器
- 有基础测试
- 有失败兜底

### 17.3 产品验收
- 用户能在 1 分钟内找回旧项目上下文
- 用户不需要重复解释背景
- Agent 能复用历史信息继续工作

---

## 18. 推荐目录结构

```text
context-bridge/
  apps/
    desktop/
    web/
    extension/
    mcp-server/
    cli/
  packages/
    core/
    parsers/
    extractor/
    storage/
    search/
    shared/
  docs/
  tests/
  scripts/
```

---

## 19. 给 AI 的开发指令

下面这段可以直接作为 AI 开发提示词使用：

```text
你是一个资深全栈工程师，请按照本开发指南实现 Context Bridge 的 MVP。

开发目标：
1. 完成项目骨架
2. 完成本地数据存储
3. 完成导入与解析
4. 完成搜索
5. 完成摘要与记忆抽取
6. 完成 MCP Server / 本地 API
7. 完成浏览器插件雏形

开发约束：
1. 默认本地优先，原始聊天内容不要默认上传云端
2. 先实现可运行 MVP，再做高级优化
3. 平台适配器必须独立
4. 原始数据和结构化数据必须分层存储
5. 每个模块都要有清晰接口与类型定义
6. 代码必须模块化、可测试、可扩展
7. 如果某一步不确定，优先实现最小可运行版本
8. 每完成一个模块，输出：实现说明、文件结构、测试方法、下一步建议

输出要求：
- 先给出项目结构
- 再给出数据模型
- 再给出模块实现
- 再给出 API / MCP 接口
- 再给出测试方案
- 最后给出后续扩展建议
```

---

## 20. 最小可运行版本定义

只要满足下面 5 条，就算 MVP 成立：

1. 可以导入一份聊天导出文件
2. 可以本地保存会话和消息
3. 可以搜索历史内容
4. 可以生成摘要和基础 memory
5. 可以通过本地接口或 MCP 读取上下文

---

## 21. 后续扩展方向

- 增加更多平台适配器
- 增加云端同步
- 增加加密备份
- 增加更强的上下文打包能力
- 增加项目图谱
- 增加跨账号合并与去重
- 增加更智能的长期记忆管理

---

## 22. 结语

这个项目的核心不是“导出聊天”，而是“让聊天变成可持续使用的上下文资产”。  
如果 MVP 做对了，它会从一个工具，变成一层个人 AI 基础设施。
