# 运营多Agent管控台 (Ops Agent Console)

> 多Agent运营管控系统，专为小红书运营设计

## 🎯 功能特性

- **多Agent协作**：Supervisor协调多个专业Agent（内容创作、发布执行、数据分析）
- **任务管理**：创建、分配、跟踪运营任务
- **小红书发布**：自动化图文发布流程
- **数据看板**：实时监控Agent状态和任务进度
- **Web管控台**：可视化管理和配置

## 📦 安装

### 方式一：作为OpenClaw插件安装

```bash
# 复制到OpenClaw扩展目录
cp -r . ~/.openclaw/extensions/ops-agent-console

# 重启Gateway
openclaw gateway restart
```

### 方式二：开发模式

```bash
# 安装依赖
npm install

# 编译后端
npm run build

# 启动前端开发服务器
cd web && npm install && npm run dev

# 启动Mock API（用于开发测试）
node mock-server.js
```

## 🚀 使用

### 1. 访问管控台

启动后访问：`http://localhost:18789/ops-console/`

### 2. 初始化Agent

首次使用时，点击"初始化默认Agent"按钮，系统会创建：

| Agent | 角色 | 职责 |
|-------|------|------|
| ops-supervisor | 主管 | 理解需求、分解任务、协调执行、汇报结果 |
| content-creator | 内容创作 | 撰写文案、选题研究、内容策划 |
| xhs-publisher | 发布执行 | 小红书图文发布、账号管理 |
| data-analyst | 数据分析 | 数据监控、爆款分析、报告输出 |

### 3. 创建任务

通过自然语言描述任务：
- "帮我写一篇关于春季穿搭的小红书"
- "分析上周的数据表现"
- "发布这篇内容到小红书"

Supervisor Agent会自动分解任务并分配给合适的专业Agent执行。

## 🛠️ API

### 任务管理

```
POST /ops-console/api/request          # 提交用户请求（主入口）
GET  /ops-console/api/tasks            # 列出任务
GET  /ops-console/api/tasks/:id        # 获取任务详情
POST /ops-console/api/tasks/:id/assign # 分配任务
POST /ops-console/api/tasks/:id/cancel # 取消任务
```

### Agent管理

```
GET  /ops-console/api/agents           # 列出Agent
GET  /ops-console/api/agents/:id       # 获取Agent详情
POST /ops-console/api/agents           # 创建Agent
PUT  /ops-console/api/agents/:id       # 更新Agent
POST /ops-console/api/agents/init      # 初始化默认Agent
```

### 小红书

```
GET  /ops-console/api/xiaohongshu/accounts  # 列出账号
POST /ops-console/api/xiaohongshu/accounts  # 添加账号
GET  /ops-console/api/xiaohongshu/posts     # 列出帖子
```

### 其他

```
GET /ops-console/api/overview    # 今日概览
GET /ops-console/api/reports     # 获取汇报
GET /ops-console/api/logs        # 获取日志
```

## 🔧 OpenClaw工具

Agent可以使用以下工具：

| 工具 | 描述 |
|------|------|
| `ops_create_task` | 创建任务 |
| `ops_get_task` | 查询任务状态 |
| `ops_list_tasks` | 列出任务 |
| `ops_complete_task` | 完成任务 |
| `ops_fail_task` | 标记任务失败 |
| `ops_list_agents` | 列出Agent |
| `ops_assign_task` | 分配任务 |
| `ops_report` | 创建汇报 |
| `ops_save_xiaohongshu_draft` | 保存小红书草稿 |
| `ops_list_xiaohongshu_posts` | 列出帖子 |
| `ops_update_xiaohongshu_post` | 更新帖子状态 |
| `ops_log` | 记录日志 |

## 📁 项目结构

```
ops-agent-console/
├── src/                        # 后端 TypeScript
│   ├── core/
│   │   └── types.ts            # 类型定义
│   ├── db/
│   │   └── database.ts         # SQLite 数据库
│   ├── agents/
│   │   ├── manager.ts          # Agent 管理器
│   │   ├── scheduler.ts        # 任务调度器
│   │   └── supervisor.ts       # Supervisor 协调器
│   ├── api/
│   │   └── routes.ts           # API 路由
│   ├── tools/
│   │   └── index.ts            # OpenClaw 工具
│   └── index.ts                # 插件入口
├── web/                        # 前端 Vue
│   ├── src/
│   │   ├── App.vue
│   │   ├── pages/
│   │   │   ├── Dashboard.vue   # 仪表盘
│   │   │   ├── Agents.vue      # Agent管理
│   │   │   ├── Tasks.vue       # 任务列表
│   │   │   ├── Posts.vue       # 小红书帖子
│   │   │   └── Logs.vue        # 活动日志
│   │   └── style.css
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── skills/                     # Agent Skills
│   ├── supervisor/
│   ├── content-creator/
│   ├── xiaohongshu-publisher/
│   └── data-analyst/
├── openclaw.plugin.json        # 插件配置
├── package.json
└── README.md
```

## ⚙️ 配置

在 `~/.openclaw/openclaw.json` 中添加：

```json
{
  "plugins": {
    "ops-agent-console": {
      "enabled": true,
      "database": "~/.openclaw/ops-console/ops.db",
      "xiaohongshu": {
        "autoPublish": false,
        "reviewRequired": true
      }
    }
  }
}
```

## 🔒 安全注意事项

- 小红书Cookie存储在本地数据库，请妥善保管
- 发布功能需要人工审核确认（可通过配置关闭）
- 建议在生产环境启用HTTPS

## 📝 待完成功能

- [ ] 实际小红书发布集成（通过浏览器自动化）
- [ ] 定时发布功能
- [ ] 多账号切换
- [ ] 数据自动抓取和分析
- [ ] 内容审核流程
- [ ] 移动端适配

## 📄 License

MIT
