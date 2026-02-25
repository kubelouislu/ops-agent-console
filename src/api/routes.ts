/**
 * API路由 - 提供给前端和OpenClaw调用的HTTP接口
 */

import type { OpenClawPluginApi, ApiRequest } from '../types/openclaw.js';
import { getDatabase } from '../db/database.js';
import { getAgentManager } from '../agents/manager.js';
import { getTaskScheduler, type TaskCreateInput } from '../agents/scheduler.js';
import { getSupervisorCoordinator, type UserRequest } from '../agents/supervisor.js';
import type { TaskStatus, TaskType, TaskPriority } from '../core/types.js';

export function registerApiRoutes(api: OpenClawPluginApi): void {
  const db = getDatabase();
  const agentManager = getAgentManager();
  const scheduler = getTaskScheduler();
  const coordinator = getSupervisorCoordinator();

  // ============ Agent 相关 ============

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/agents',
    handler: async () => {
      const agents = agentManager.listAgents();
      return { success: true, data: agents };
    },
  });

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/agents/:id',
    handler: async (req: ApiRequest) => {
      const agent = agentManager.getAgent(req.params.id);
      return agent 
        ? { success: true, data: agent }
        : { success: false, error: 'Agent not found' };
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/agents',
    handler: async (req: ApiRequest) => {
      try {
        const agent = agentManager.createAgent(req.body);
        return { success: true, data: agent };
      } catch (error) {
        return { success: false, error: String(error) };
      }
    },
  });

  api.registerRoute({
    method: 'PUT',
    path: '/ops-console/api/agents/:id',
    handler: async (req: ApiRequest) => {
      const agent = agentManager.updateAgent(req.params.id, req.body);
      return agent 
        ? { success: true, data: agent }
        : { success: false, error: 'Agent not found' };
    },
  });

  api.registerRoute({
    method: 'DELETE',
    path: '/ops-console/api/agents/:id',
    handler: async (req: ApiRequest) => {
      agentManager.deleteAgent(req.params.id);
      return { success: true };
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/agents/init',
    handler: async () => {
      agentManager.initializeDefaultAgents();
      return { success: true, data: agentManager.listAgents() };
    },
  });

  // ============ Task 相关 ============

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/tasks',
    handler: async (req: ApiRequest) => {
      const { status, agentId, type } = req.query;
      const tasks = scheduler.listTasks({ 
        status: status as TaskStatus | undefined, 
        agentId, 
        type: type as TaskType | undefined
      });
      return { success: true, data: tasks };
    },
  });

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/tasks/:id',
    handler: async (req: ApiRequest) => {
      const taskProgress = coordinator.getTaskProgress(req.params.id);
      return { success: true, data: taskProgress };
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/tasks',
    handler: async (req: ApiRequest) => {
      try {
        const task = scheduler.createTask(req.body as TaskCreateInput);
        return { success: true, data: task };
      } catch (error) {
        return { success: false, error: String(error) };
      }
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/tasks/:id/assign',
    handler: async (req: ApiRequest) => {
      const { agentId } = req.body;
      const success = scheduler.assignTask(req.params.id, agentId);
      return { success, message: success ? 'Task assigned' : 'Failed to assign task' };
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/tasks/:id/cancel',
    handler: async (req: ApiRequest) => {
      const success = scheduler.cancelTask(req.params.id);
      return { success, message: success ? 'Task cancelled' : 'Failed to cancel task' };
    },
  });

  // ============ Supervisor ============

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/request',
    handler: async (req: ApiRequest) => {
      try {
        const { text, context } = req.body as UserRequest;
        const task = await coordinator.handleUserRequest({ text, context });
        return { success: true, data: task };
      } catch (error) {
        return { success: false, error: String(error) };
      }
    },
  });

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/overview',
    handler: async () => {
      const overview = coordinator.getTodayOverview();
      return { success: true, data: overview };
    },
  });

  // ============ 小红书相关 ============

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/xiaohongshu/accounts',
    handler: async () => {
      const accounts = db.listXiaohongshuAccounts();
      return { success: true, data: accounts };
    },
  });

  api.registerRoute({
    method: 'POST',
    path: '/ops-console/api/xiaohongshu/accounts',
    handler: async (req: ApiRequest) => {
      db.createXiaohongshuAccount(req.body);
      return { success: true };
    },
  });

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/xiaohongshu/posts',
    handler: async (req: ApiRequest) => {
      const { status, accountId } = req.query;
      const posts = db.listXiaohongshuPosts({ status, accountId });
      return { success: true, data: posts };
    },
  });

  // ============ 报告与日志 ============

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/reports',
    handler: async (req: ApiRequest) => {
      const limit = parseInt(req.query.limit as string) || 50;
      const reports = db.listReports(limit);
      return { success: true, data: reports };
    },
  });

  api.registerRoute({
    method: 'GET',
    path: '/ops-console/api/logs',
    handler: async (req: ApiRequest) => {
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = db.listLogs(limit);
      return { success: true, data: logs };
    },
  });
}
