/**
 * 数据库层 - SQLite存储
 */

import Database from 'better-sqlite3';
import type { AgentConfig, Task, XiaohongshuAccount, XiaohongshuPost, AgentReport, ActivityLog } from '../core/types.js';
import { homedir } from 'os';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

interface AgentRow {
  id: string;
  name: string;
  role: string;
  enabled: number;
  model: string;
  system_prompt: string | null;
  workspace: string | null;
  tools: string | null;
  skills: string | null;
  created_at: number;
  updated_at: number;
}

interface TaskRow {
  id: string;
  type: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  assigned_agent: string | null;
  parent_task_id: string | null;
  sub_task_ids: string | null;
  input: string | null;
  output: string | null;
  error: string | null;
  created_at: number;
  updated_at: number;
  started_at: number | null;
  completed_at: number | null;
}

interface PostRow {
  id: string;
  account_id: string;
  title: string | null;
  content: string | null;
  images: string | null;
  tags: string | null;
  status: string;
  scheduled_at: number | null;
  published_at: number | null;
  xhs_note_id: string | null;
  view_count: number;
  like_count: number;
  comment_count: number;
  created_at: number;
  updated_at: number;
}

interface ReportRow {
  id: string;
  agent_id: string;
  task_id: string | null;
  type: string;
  title: string | null;
  content: string | null;
  metadata: string | null;
  created_at: number;
}

interface LogRow {
  id: string;
  agent_id: string | null;
  task_id: string | null;
  action: string;
  details: string | null;
  level: string;
  timestamp: number;
}

interface AccountRow {
  id: string;
  name: string;
  cookie: string | null;
  status: string;
  last_publish: number | null;
  publish_count: number;
}

export class OpsDatabase {
  private db: Database.Database;

  constructor(dbPath: string = '~/.openclaw/ops-console/ops.db') {
    const expandedPath = dbPath.replace('~', homedir());
    mkdirSync(dirname(expandedPath), { recursive: true });
    this.db = new Database(expandedPath);
    this.initTables();
  }

  private initTables() {
    this.db.exec(`
      -- Agent配置表
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        enabled INTEGER DEFAULT 1,
        model TEXT NOT NULL,
        system_prompt TEXT,
        workspace TEXT,
        tools TEXT,
        skills TEXT,
        created_at INTEGER,
        updated_at INTEGER
      );

      -- 任务表
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        priority TEXT DEFAULT 'normal',
        status TEXT DEFAULT 'pending',
        assigned_agent TEXT,
        parent_task_id TEXT,
        sub_task_ids TEXT,
        input TEXT,
        output TEXT,
        error TEXT,
        created_at INTEGER,
        updated_at INTEGER,
        started_at INTEGER,
        completed_at INTEGER
      );

      -- 小红书账号表
      CREATE TABLE IF NOT EXISTS xiaohongshu_accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        cookie TEXT,
        status TEXT DEFAULT 'active',
        last_publish INTEGER,
        publish_count INTEGER DEFAULT 0
      );

      -- 小红书帖子表
      CREATE TABLE IF NOT EXISTS xiaohongshu_posts (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        title TEXT,
        content TEXT,
        images TEXT,
        tags TEXT,
        status TEXT DEFAULT 'draft',
        scheduled_at INTEGER,
        published_at INTEGER,
        xhs_note_id TEXT,
        view_count INTEGER DEFAULT 0,
        like_count INTEGER DEFAULT 0,
        comment_count INTEGER DEFAULT 0,
        created_at INTEGER,
        updated_at INTEGER
      );

      -- Agent汇报表
      CREATE TABLE IF NOT EXISTS agent_reports (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        task_id TEXT,
        type TEXT NOT NULL,
        title TEXT,
        content TEXT,
        metadata TEXT,
        created_at INTEGER
      );

      -- 活动日志表
      CREATE TABLE IF NOT EXISTS activity_logs (
        id TEXT PRIMARY KEY,
        agent_id TEXT,
        task_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        level TEXT DEFAULT 'info',
        timestamp INTEGER
      );

      -- 自动发布配置表
      CREATE TABLE IF NOT EXISTS auto_publish_config (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        enabled INTEGER DEFAULT 0,
        publish_interval_minutes INTEGER DEFAULT 60,
        content_direction TEXT DEFAULT '',
        auto_reply_comments INTEGER DEFAULT 1,
        reply_templates TEXT,
        last_publish_time INTEGER,
        next_publish_time INTEGER,
        created_at INTEGER,
        updated_at INTEGER
      );

      -- 评论队列表
      CREATE TABLE IF NOT EXISTS comment_queue (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL,
        comment_id TEXT NOT NULL,
        comment_text TEXT,
        commenter_name TEXT,
        status TEXT DEFAULT 'pending',
        reply_text TEXT,
        created_at INTEGER,
        replied_at INTEGER
      );

      -- 创建索引
      CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
      CREATE INDEX IF NOT EXISTS idx_tasks_assigned_agent ON tasks(assigned_agent);
      CREATE INDEX IF NOT EXISTS idx_tasks_type ON tasks(type);
      CREATE INDEX IF NOT EXISTS idx_posts_status ON xiaohongshu_posts(status);
      CREATE INDEX IF NOT EXISTS idx_reports_agent ON agent_reports(agent_id);
      CREATE INDEX IF NOT EXISTS idx_reports_task ON agent_reports(task_id);
    `);
  }

  // ============ Agent CRUD ============

  createAgent(agent: AgentConfig): void {
    const stmt = this.db.prepare(`
      INSERT INTO agents (id, name, role, enabled, model, system_prompt, workspace, tools, skills, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      agent.id,
      agent.name,
      agent.role,
      agent.enabled ? 1 : 0,
      agent.model,
      agent.systemPrompt,
      agent.workspace || null,
      JSON.stringify(agent.tools || []),
      JSON.stringify(agent.skills || []),
      agent.createdAt,
      agent.updatedAt
    );
  }

  getAgent(id: string): AgentConfig | null {
    const row = this.db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as AgentRow | undefined;
    if (!row) return null;
    return this.rowToAgent(row);
  }

  listAgents(): AgentConfig[] {
    const rows = this.db.prepare('SELECT * FROM agents ORDER BY created_at DESC').all() as AgentRow[];
    return rows.map(this.rowToAgent);
  }

  updateAgent(id: string, updates: Partial<AgentConfig>): void {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.name !== undefined) { fields.push('name = ?'); values.push(updates.name); }
    if (updates.role !== undefined) { fields.push('role = ?'); values.push(updates.role); }
    if (updates.enabled !== undefined) { fields.push('enabled = ?'); values.push(updates.enabled ? 1 : 0); }
    if (updates.model !== undefined) { fields.push('model = ?'); values.push(updates.model); }
    if (updates.systemPrompt !== undefined) { fields.push('system_prompt = ?'); values.push(updates.systemPrompt); }
    if (updates.workspace !== undefined) { fields.push('workspace = ?'); values.push(updates.workspace); }
    if (updates.tools !== undefined) { fields.push('tools = ?'); values.push(JSON.stringify(updates.tools)); }
    if (updates.skills !== undefined) { fields.push('skills = ?'); values.push(JSON.stringify(updates.skills)); }
    
    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);

    this.db.prepare(`UPDATE agents SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  deleteAgent(id: string): void {
    this.db.prepare('DELETE FROM agents WHERE id = ?').run(id);
  }

  private rowToAgent(row: AgentRow): AgentConfig {
    return {
      id: row.id,
      name: row.name,
      role: row.role as AgentConfig['role'],
      enabled: !!row.enabled,
      model: row.model,
      systemPrompt: row.system_prompt || '',
      workspace: row.workspace || undefined,
      tools: JSON.parse(row.tools || '[]'),
      skills: JSON.parse(row.skills || '[]'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // ============ Task CRUD ============

  createTask(task: Task): void {
    const stmt = this.db.prepare(`
      INSERT INTO tasks (id, type, title, description, priority, status, assigned_agent, parent_task_id, sub_task_ids, input, output, error, created_at, updated_at, started_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      task.id,
      task.type,
      task.title,
      task.description || null,
      task.priority,
      task.status,
      task.assignedAgent || null,
      task.parentTaskId || null,
      JSON.stringify(task.subTaskIds || []),
      JSON.stringify(task.input),
      task.output ? JSON.stringify(task.output) : null,
      task.error || null,
      task.createdAt,
      task.updatedAt,
      task.startedAt || null,
      task.completedAt || null
    );
  }

  getTask(id: string): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskRow | undefined;
    if (!row) return null;
    return this.rowToTask(row);
  }

  listTasks(filter?: { status?: string; agentId?: string; type?: string }): Task[] {
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params: unknown[] = [];

    if (filter?.status) {
      sql += ' AND status = ?';
      params.push(filter.status);
    }
    if (filter?.agentId) {
      sql += ' AND assigned_agent = ?';
      params.push(filter.agentId);
    }
    if (filter?.type) {
      sql += ' AND type = ?';
      params.push(filter.type);
    }

    sql += ' ORDER BY created_at DESC';

    const rows = this.db.prepare(sql).all(...params) as TaskRow[];
    return rows.map(this.rowToTask);
  }

  updateTask(id: string, updates: Partial<Task>): void {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.status !== undefined) { fields.push('status = ?'); values.push(updates.status); }
    if (updates.assignedAgent !== undefined) { fields.push('assigned_agent = ?'); values.push(updates.assignedAgent); }
    if (updates.output !== undefined) { fields.push('output = ?'); values.push(JSON.stringify(updates.output)); }
    if (updates.error !== undefined) { fields.push('error = ?'); values.push(updates.error); }
    if (updates.subTaskIds !== undefined) { fields.push('sub_task_ids = ?'); values.push(JSON.stringify(updates.subTaskIds)); }
    if (updates.startedAt !== undefined) { fields.push('started_at = ?'); values.push(updates.startedAt); }
    if (updates.completedAt !== undefined) { fields.push('completed_at = ?'); values.push(updates.completedAt); }
    
    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);

    this.db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  private rowToTask(row: TaskRow): Task {
    return {
      id: row.id,
      type: row.type as Task['type'],
      title: row.title,
      description: row.description || '',
      priority: row.priority as Task['priority'],
      status: row.status as Task['status'],
      assignedAgent: row.assigned_agent || undefined,
      parentTaskId: row.parent_task_id || undefined,
      subTaskIds: JSON.parse(row.sub_task_ids || '[]'),
      input: JSON.parse(row.input || '{}'),
      output: row.output ? JSON.parse(row.output) : undefined,
      error: row.error || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      startedAt: row.started_at || undefined,
      completedAt: row.completed_at || undefined,
    };
  }

  // ============ 小红书账号 CRUD ============

  createXiaohongshuAccount(account: XiaohongshuAccount): void {
    this.db.prepare(`
      INSERT INTO xiaohongshu_accounts (id, name, cookie, status, last_publish, publish_count)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(account.id, account.name, account.cookie || null, account.status, account.lastPublish || null, account.publishCount || 0);
  }

  listXiaohongshuAccounts(): XiaohongshuAccount[] {
    const rows = this.db.prepare('SELECT * FROM xiaohongshu_accounts').all() as AccountRow[];
    return rows.map(row => ({
      id: row.id,
      name: row.name,
      cookie: row.cookie || undefined,
      status: row.status as XiaohongshuAccount['status'],
      lastPublish: row.last_publish || undefined,
      publishCount: row.publish_count,
    }));
  }

  // ============ 小红书帖子 CRUD ============

  createXiaohongshuPost(post: XiaohongshuPost): void {
    this.db.prepare(`
      INSERT INTO xiaohongshu_posts (id, account_id, title, content, images, tags, status, scheduled_at, published_at, xhs_note_id, view_count, like_count, comment_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      post.id, post.accountId, post.title, post.content,
      JSON.stringify(post.images), JSON.stringify(post.tags),
      post.status, post.scheduledAt || null, post.publishedAt || null,
      post.xhsNoteId || null, post.viewCount || 0, post.likeCount || 0, post.commentCount || 0,
      post.createdAt, post.updatedAt
    );
  }

  listXiaohongshuPosts(filter?: { status?: string; accountId?: string }): XiaohongshuPost[] {
    let sql = 'SELECT * FROM xiaohongshu_posts WHERE 1=1';
    const params: unknown[] = [];

    if (filter?.status) { sql += ' AND status = ?'; params.push(filter.status); }
    if (filter?.accountId) { sql += ' AND account_id = ?'; params.push(filter.accountId); }

    sql += ' ORDER BY created_at DESC';

    const rows = this.db.prepare(sql).all(...params) as PostRow[];
    return rows.map(row => ({
      id: row.id,
      accountId: row.account_id,
      title: row.title || '',
      content: row.content || '',
      images: JSON.parse(row.images || '[]'),
      tags: JSON.parse(row.tags || '[]'),
      status: row.status as XiaohongshuPost['status'],
      scheduledAt: row.scheduled_at || undefined,
      publishedAt: row.published_at || undefined,
      xhsNoteId: row.xhs_note_id || undefined,
      viewCount: row.view_count,
      likeCount: row.like_count,
      commentCount: row.comment_count,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  updateXiaohongshuPost(id: string, updates: Partial<XiaohongshuPost>): void {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.status !== undefined) { fields.push('status = ?'); values.push(updates.status); }
    if (updates.title !== undefined) { fields.push('title = ?'); values.push(updates.title); }
    if (updates.content !== undefined) { fields.push('content = ?'); values.push(updates.content); }
    if (updates.images !== undefined) { fields.push('images = ?'); values.push(JSON.stringify(updates.images)); }
    if (updates.tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(updates.tags)); }
    if (updates.publishedAt !== undefined) { fields.push('published_at = ?'); values.push(updates.publishedAt); }
    if (updates.xhsNoteId !== undefined) { fields.push('xhs_note_id = ?'); values.push(updates.xhsNoteId); }
    
    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);

    this.db.prepare(`UPDATE xiaohongshu_posts SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  // ============ 汇报与日志 ============

  createReport(report: AgentReport): void {
    this.db.prepare(`
      INSERT INTO agent_reports (id, agent_id, task_id, type, title, content, metadata, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(report.id, report.agentId, report.taskId || null, report.type, report.title, report.content, JSON.stringify(report.metadata || {}), report.createdAt);
  }

  listReports(limit = 50): AgentReport[] {
    const rows = this.db.prepare('SELECT * FROM agent_reports ORDER BY created_at DESC LIMIT ?').all(limit) as ReportRow[];
    return rows.map(row => ({
      id: row.id,
      agentId: row.agent_id,
      taskId: row.task_id || undefined,
      type: row.type as AgentReport['type'],
      title: row.title || '',
      content: row.content || '',
      metadata: JSON.parse(row.metadata || '{}'),
      createdAt: row.created_at,
    }));
  }

  createLog(log: ActivityLog): void {
    this.db.prepare(`
      INSERT INTO activity_logs (id, agent_id, task_id, action, details, level, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(log.id, log.agentId || null, log.taskId || null, log.action, log.details, log.level, log.timestamp);
  }

  listLogs(limit = 100): ActivityLog[] {
    const rows = this.db.prepare('SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT ?').all(limit) as LogRow[];
    return rows.map(row => ({
      id: row.id,
      agentId: row.agent_id || undefined,
      taskId: row.task_id || undefined,
      action: row.action,
      details: row.details || '',
      level: row.level as ActivityLog['level'],
      timestamp: row.timestamp,
    }));
  }

  close(): void {
    this.db.close();
  }
}

// 单例实例
let dbInstance: OpsDatabase | null = null;

export function getDatabase(dbPath?: string): OpsDatabase {
  if (!dbInstance) {
    dbInstance = new OpsDatabase(dbPath);
  }
  return dbInstance;
}
