/**
 * 运营多Agent管控台 - 核心类型定义
 */

// ============ Agent 相关类型 ============

export type AgentRole = 'supervisor' | 'content_creator' | 'publisher' | 'analyst';

export interface AgentConfig {
  id: string;
  name: string;
  role: AgentRole;
  enabled: boolean;
  model: string;
  systemPrompt: string;
  workspace?: string;
  tools?: string[];
  skills?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AgentInstance {
  config: AgentConfig;
  status: 'idle' | 'busy' | 'error' | 'offline';
  currentTask?: string;
  lastActivity?: number;
  error?: string;
}

// ============ 任务相关类型 ============

export type TaskStatus = 'pending' | 'assigned' | 'running' | 'completed' | 'failed' | 'cancelled';
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TaskType = 
  | 'create_content'      // 内容创作
  | 'publish_xiaohongshu' // 发布小红书
  | 'analyze_data'        // 数据分析
  | 'research_topic'      // 选题研究
  | 'coordinate';         // 协调任务

export interface Task {
  id: string;
  type: TaskType;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignedAgent?: string;
  parentTaskId?: string;
  subTaskIds?: string[];
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface TaskTemplate {
  id: string;
  name: string;
  type: TaskType;
  description: string;
  defaultInput: Record<string, unknown>;
  agentAssignment: AgentRole | AgentRole[];
}

// ============ 小红书相关类型 ============

export interface XiaohongshuAccount {
  id: string;
  name: string;
  cookie?: string;
  status: 'active' | 'inactive' | 'error';
  lastPublish?: number;
  publishCount: number;
}

export interface XiaohongshuPost {
  id: string;
  accountId: string;
  title: string;
  content: string;
  images: string[];
  tags: string[];
  status: 'draft' | 'pending_review' | 'scheduled' | 'published' | 'failed';
  scheduledAt?: number;
  publishedAt?: number;
  xhsNoteId?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  createdAt: number;
  updatedAt: number;
}

// ============ 汇报与日志 ============

export interface AgentReport {
  id: string;
  agentId: string;
  taskId: string;
  type: 'progress' | 'completion' | 'error' | 'summary';
  title: string;
  content: string;
  metadata?: Record<string, unknown>;
  createdAt: number;
}

export interface ActivityLog {
  id: string;
  agentId?: string;
  taskId?: string;
  action: string;
  details: string;
  level: 'info' | 'warning' | 'error' | 'success';
  timestamp: number;
}

// ============ 系统配置 ============

export interface OpsConsoleConfig {
  database: string;
  agents: Record<string, Partial<AgentConfig>>;
  xiaohongshu: {
    autoPublish: boolean;
    reviewRequired: boolean;
    defaultAccount?: string;
  };
  supervisor: {
    reportInterval: number;
    autoAssign: boolean;
  };
}
