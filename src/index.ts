/**
 * 运营多Agent管控台 - 插件入口
 */

import type { OpenClawPluginApi } from './types/openclaw.js';
import { registerApiRoutes } from './api/routes.js';
import { registerOpsConsoleTools } from './tools/index.js';
import { getAgentManager } from './agents/manager.js';
import { getDatabase } from './db/database.js';

const plugin = {
  id: 'ops-agent-console',
  name: '运营多Agent管控台',
  description: '多Agent运营管控系统，支持小红书图文发布、内容创作、数据分析',

  configSchema: {
    type: 'object',
    properties: {
      database: { type: 'string', description: 'SQLite数据库路径' },
      xiaohongshu: {
        type: 'object',
        properties: {
          autoPublish: { type: 'boolean' },
          reviewRequired: { type: 'boolean' },
        },
      },
    },
  },

  register(api: OpenClawPluginApi) {
    console.log('[OpsConsole] 正在初始化运营多Agent管控台...');

    // 初始化数据库
    getDatabase(api.config?.database as string | undefined);
    console.log('[OpsConsole] 数据库初始化完成');

    // 初始化Agent管理器
    const agentManager = getAgentManager();
    agentManager.initializeDefaultAgents();
    console.log('[OpsConsole] 默认Agent已初始化');

    // 注册OpenClaw工具
    registerOpsConsoleTools(api);
    console.log('[OpsConsole] 工具已注册');

    // 注册API路由
    registerApiRoutes(api);
    console.log('[OpsConsole] API路由已注册');

    // 注册静态文件服务（前端）
    if (api.config?.webDir) {
      api.registerStatic('/ops-console', api.config.webDir as string);
    }

    console.log('[OpsConsole] 运营多Agent管控台初始化完成');
    console.log('[OpsConsole] 访问地址: http://localhost:18789/ops-console');
  },
};

export default plugin;

// 导出类型
export * from './core/types.js';
export { getDatabase } from './db/database.js';
export { getAgentManager, AGENT_TEMPLATES } from './agents/manager.js';
export { getTaskScheduler } from './agents/scheduler.js';
export { getSupervisorCoordinator } from './agents/supervisor.js';
