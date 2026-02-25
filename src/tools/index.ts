/**
 * OpenClaw工具注册 - 让Agent可以调用管控台功能
 */

import type { OpenClawPluginApi } from '../types/openclaw.js';
import { getDatabase } from '../db/database.js';
import { getAgentManager } from '../agents/manager.js';
import { getTaskScheduler } from '../agents/scheduler.js';
import { getSupervisorCoordinator } from '../agents/supervisor.js';
import type { TaskType, TaskStatus, TaskPriority, AgentRole } from '../core/types.js';
import { randomUUID } from 'crypto';

export function registerOpsConsoleTools(api: OpenClawPluginApi): void {
  const db = getDatabase();
  const agentManager = getAgentManager();
  const scheduler = getTaskScheduler();
  const coordinator = getSupervisorCoordinator();

  // ============ 任务管理工具 ============

  api.registerTool({
    name: 'ops_create_task',
    description: '创建一个新的运营任务',
    parameters: {
      type: 'object',
      properties: {
        type: { 
          type: 'string', 
          enum: ['create_content', 'publish_xiaohongshu', 'analyze_data', 'research_topic'],
          description: '任务类型'
        },
        title: { type: 'string', description: '任务标题' },
        description: { type: 'string', description: '任务描述' },
        input: { type: 'object', description: '任务输入参数' },
        priority: { 
          type: 'string', 
          enum: ['low', 'normal', 'high', 'urgent'],
          default: 'normal'
        },
      },
      required: ['type', 'title', 'input'],
    },
    handler: async (params: Record<string, unknown>) => {
      const task = scheduler.createTask({
        type: params.type as TaskType,
        title: params.title as string,
        description: (params.description as string) || '',
        input: params.input as Record<string, unknown>,
        priority: (params.priority as TaskPriority) || 'normal',
      });
      return { success: true, task };
    },
  });

  api.registerTool({
    name: 'ops_get_task',
    description: '查询任务状态和进度',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: '任务ID' },
      },
      required: ['taskId'],
    },
    handler: async (params: Record<string, unknown>) => {
      const progress = coordinator.getTaskProgress(params.taskId as string);
      return { success: true, ...progress };
    },
  });

  api.registerTool({
    name: 'ops_list_tasks',
    description: '列出任务列表',
    parameters: {
      type: 'object',
      properties: {
        status: { 
          type: 'string', 
          enum: ['pending', 'assigned', 'running', 'completed', 'failed', 'cancelled']
        },
        limit: { type: 'number', default: 20 },
      },
    },
    handler: async (params: Record<string, unknown>) => {
      const tasks = scheduler.listTasks({ status: params.status as TaskStatus });
      return { success: true, tasks: tasks.slice(0, (params.limit as number) || 20) };
    },
  });

  api.registerTool({
    name: 'ops_complete_task',
    description: '标记任务为已完成',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: '任务ID' },
        output: { type: 'object', description: '任务输出结果' },
      },
      required: ['taskId'],
    },
    handler: async (params: Record<string, unknown>) => {
      const success = scheduler.completeTask(params.taskId as string, (params.output as Record<string, unknown>) || {});
      return { success };
    },
  });

  api.registerTool({
    name: 'ops_fail_task',
    description: '标记任务为失败',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: '任务ID' },
        error: { type: 'string', description: '错误信息' },
      },
      required: ['taskId', 'error'],
    },
    handler: async (params: Record<string, unknown>) => {
      const success = scheduler.failTask(params.taskId as string, params.error as string);
      return { success };
    },
  });

  // ============ Agent管理工具 ============

  api.registerTool({
    name: 'ops_list_agents',
    description: '列出所有可用的Agent及其状态',
    parameters: {
      type: 'object',
      properties: {
        role: { 
          type: 'string',
          enum: ['supervisor', 'content_creator', 'publisher', 'analyst']
        },
      },
    },
    handler: async (params: Record<string, unknown>) => {
      const agents = params.role 
        ? agentManager.listAgentsByRole(params.role as AgentRole)
        : agentManager.listAgents();
      return { success: true, agents };
    },
  });

  api.registerTool({
    name: 'ops_assign_task',
    description: '将任务分配给指定的Agent',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: '任务ID' },
        agentId: { type: 'string', description: 'Agent ID（可选，不填则自动选择）' },
      },
      required: ['taskId'],
    },
    handler: async (params: Record<string, unknown>) => {
      const success = scheduler.assignTask(params.taskId as string, params.agentId as string | undefined);
      return { success };
    },
  });

  // ============ 汇报工具 ============

  api.registerTool({
    name: 'ops_report',
    description: '向用户汇报任务进度或结果',
    parameters: {
      type: 'object',
      properties: {
        type: { 
          type: 'string',
          enum: ['progress', 'completion', 'error', 'summary'],
          description: '汇报类型'
        },
        taskId: { type: 'string', description: '相关任务ID' },
        title: { type: 'string', description: '汇报标题' },
        content: { type: 'string', description: '汇报内容' },
        metadata: { type: 'object', description: '额外元数据' },
      },
      required: ['type', 'title', 'content'],
    },
    handler: async (params: Record<string, unknown>) => {
      const report = {
        id: `report-${randomUUID()}`,
        agentId: 'unknown',
        taskId: params.taskId as string | undefined,
        type: params.type as 'progress' | 'completion' | 'error' | 'summary',
        title: params.title as string,
        content: params.content as string,
        metadata: params.metadata as Record<string, unknown>,
        createdAt: Date.now(),
      };
      db.createReport(report);
      return { success: true, report };
    },
  });

  // ============ 小红书工具 ============

  api.registerTool({
    name: 'ops_save_xiaohongshu_draft',
    description: '保存小红书帖子草稿',
    parameters: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账号ID' },
        title: { type: 'string', description: '标题' },
        content: { type: 'string', description: '正文内容' },
        images: { type: 'array', items: { type: 'string' }, description: '图片路径列表' },
        tags: { type: 'array', items: { type: 'string' }, description: '话题标签' },
      },
      required: ['accountId', 'content'],
    },
    handler: async (params: Record<string, unknown>) => {
      const post = {
        id: `post-${randomUUID()}`,
        accountId: params.accountId as string,
        title: (params.title as string) || '',
        content: params.content as string,
        images: (params.images as string[]) || [],
        tags: (params.tags as string[]) || [],
        status: 'draft' as const,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      db.createXiaohongshuPost(post);
      return { success: true, post };
    },
  });

  api.registerTool({
    name: 'ops_list_xiaohongshu_posts',
    description: '列出小红书帖子',
    parameters: {
      type: 'object',
      properties: {
        status: { 
          type: 'string',
          enum: ['draft', 'pending_review', 'scheduled', 'published', 'failed']
        },
        accountId: { type: 'string' },
      },
    },
    handler: async (params: Record<string, unknown>) => {
      const posts = db.listXiaohongshuPosts({
        status: params.status as string,
        accountId: params.accountId as string,
      });
      return { success: true, posts };
    },
  });

  api.registerTool({
    name: 'ops_update_xiaohongshu_post',
    description: '更新小红书帖子状态',
    parameters: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: '帖子ID' },
        status: { type: 'string', description: '新状态' },
        xhsNoteId: { type: 'string', description: '小红书笔记ID（发布成功后）' },
      },
      required: ['postId', 'status'],
    },
    handler: async (params: Record<string, unknown>) => {
      const updates: Record<string, unknown> = { status: params.status };
      if (params.xhsNoteId) updates.xhsNoteId = params.xhsNoteId;
      if (params.status === 'published') updates.publishedAt = Date.now();
      
      db.updateXiaohongshuPost(params.postId as string, updates);
      return { success: true };
    },
  });

  // ============ 日志工具 ============

  api.registerTool({
    name: 'ops_log',
    description: '记录活动日志',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: '操作名称' },
        details: { type: 'string', description: '详细信息' },
        level: { 
          type: 'string', 
          enum: ['info', 'warning', 'error', 'success'],
          default: 'info'
        },
        taskId: { type: 'string', description: '相关任务ID' },
      },
      required: ['action', 'details'],
    },
    handler: async (params: Record<string, unknown>) => {
      const log = {
        id: `log-${randomUUID()}`,
        taskId: params.taskId as string | undefined,
        action: params.action as string,
        details: params.details as string,
        level: (params.level as 'info' | 'warning' | 'error' | 'success') || 'info',
        timestamp: Date.now(),
      };
      db.createLog(log);
      return { success: true };
    },
  });

  console.log('[OpsConsole] 工具已注册完成');
}
