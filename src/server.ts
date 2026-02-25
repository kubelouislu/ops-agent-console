/**
 * 运营多Agent管控台 - 独立后端服务器
 * 用于开发测试，不依赖OpenClaw Gateway
 */

import { createServer, IncomingMessage, ServerResponse } from 'http';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { homedir } from 'os';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 配置
const PORT = parseInt(process.env.PORT || '18790');
const WEB_DIR = process.env.WEB_DIR || join(__dirname, '..', 'web', 'dist');

// 动态导入编译后的模块
async function main() {
  // 初始化数据库和模块
  const { getDatabase } = await import('./db/database.js');
  const { getAgentManager } = await import('./agents/manager.js');
  const { getTaskScheduler } = await import('./agents/scheduler.js');
  const { getSupervisorCoordinator } = await import('./agents/supervisor.js');
  const { getConfigManager } = await import('./db/config-manager.js');

  const db = getDatabase();
  const agentManager = getAgentManager();
  const scheduler = getTaskScheduler();
  const coordinator = getSupervisorCoordinator();
  const configManager = getConfigManager();

  // 初始化默认Agent
  agentManager.initializeDefaultAgents();
  console.log('[OpsConsole] 默认Agent已初始化');

  // 创建默认账号
  const accounts = db.listXiaohongshuAccounts();
  if (accounts.length === 0) {
    db.createXiaohongshuAccount({
      id: 'cat-science',
      name: '猫咪科普',
      status: 'active',
      publishCount: 0,
    });
    console.log('[OpsConsole] 默认账号"猫咪科普"已创建');
  }

  // JSON解析中间件
  const parseBody = (req: IncomingMessage): Promise<any> => {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (e) {
          resolve({});
        }
      });
      req.on('error', reject);
    });
  };

  // 响应JSON
  const json = (res: ServerResponse, data: any, status = 200) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end(JSON.stringify(data));
  };

  // 路由处理器
  const routes: Record<string, (req: IncomingMessage, res: ServerResponse, params: Record<string, string>) => Promise<void>> = {
    // ============ Agents ============
    'GET:/ops-console/api/agents': async (req, res) => {
      json(res, { success: true, data: agentManager.listAgents() });
    },
    'POST:/ops-console/api/agents/init': async (req, res) => {
      agentManager.initializeDefaultAgents();
      json(res, { success: true, data: agentManager.listAgents() });
    },
    'GET:/ops-console/api/agents/:id': async (req, res, params) => {
      const agent = agentManager.getAgent(params.id);
      agent ? json(res, { success: true, data: agent }) : json(res, { success: false, error: 'Not found' }, 404);
    },
    'DELETE:/ops-console/api/agents/:id': async (req, res, params) => {
      agentManager.deleteAgent(params.id);
      json(res, { success: true });
    },
    'POST:/ops-console/api/agents': async (req, res) => {
      const body = await parseBody(req);
      try {
        const agent = agentManager.createAgent(body);
        json(res, { success: true, data: agent });
      } catch (e) {
        json(res, { success: false, error: String(e) }, 400);
      }
    },
    'PUT:/ops-console/api/agents/:id': async (req, res, params) => {
      const body = await parseBody(req);
      const agent = agentManager.updateAgent(params.id, body);
      agent ? json(res, { success: true, data: agent }) : json(res, { success: false, error: 'Not found' }, 404);
    },

    // ============ Tasks ============
    'GET:/ops-console/api/tasks': async (req, res) => {
      const url = new URL(req.url || '', `http://localhost`);
      const status = url.searchParams.get('status') as import('./core/types.js').TaskStatus | undefined;
      const tasks = scheduler.listTasks({ status });
      json(res, { success: true, data: tasks });
    },
    'GET:/ops-console/api/tasks/:id': async (req, res, params) => {
      const progress = coordinator.getTaskProgress(params.id);
      json(res, { success: true, data: progress });
    },
    'POST:/ops-console/api/tasks': async (req, res) => {
      const body = await parseBody(req);
      try {
        const task = scheduler.createTask(body);
        json(res, { success: true, data: task });
      } catch (e) {
        json(res, { success: false, error: String(e) }, 400);
      }
    },
    'POST:/ops-console/api/tasks/:id/assign': async (req, res, params) => {
      const body = await parseBody(req);
      const success = scheduler.assignTask(params.id, body.agentId);
      json(res, { success });
    },
    'POST:/ops-console/api/tasks/:id/cancel': async (req, res, params) => {
      const success = scheduler.cancelTask(params.id);
      json(res, { success });
    },

    // ============ Supervisor ============
    'POST:/ops-console/api/request': async (req, res) => {
      const body = await parseBody(req);
      try {
        const task = await coordinator.handleUserRequest({ text: body.text, context: body.context });
        json(res, { success: true, data: task });
      } catch (e) {
        json(res, { success: false, error: String(e) }, 400);
      }
    },
    'GET:/ops-console/api/overview': async (req, res) => {
      const overview = coordinator.getTodayOverview();
      json(res, { success: true, data: overview });
    },

    // ============ Xiaohongshu Accounts ============
    'GET:/ops-console/api/xiaohongshu/accounts': async (req, res) => {
      json(res, { success: true, data: db.listXiaohongshuAccounts() });
    },
    'POST:/ops-console/api/xiaohongshu/accounts': async (req, res) => {
      const body = await parseBody(req);
      db.createXiaohongshuAccount(body);
      json(res, { success: true });
    },

    // ============ Xiaohongshu Posts ============
    'GET:/ops-console/api/xiaohongshu/posts': async (req, res) => {
      const url = new URL(req.url || '', `http://localhost`);
      const status = url.searchParams.get('status') || undefined;
      const accountId = url.searchParams.get('accountId') || undefined;
      json(res, { success: true, data: db.listXiaohongshuPosts({ status, accountId }) });
    },

    // ============ Auto Publish Config ============
    'GET:/ops-console/api/config/:accountId': async (req, res, params) => {
      const config = configManager.getAutoPublishConfig(params.accountId);
      json(res, { success: true, data: config });
    },
    'POST:/ops-console/api/config/:accountId': async (req, res, params) => {
      const body = await parseBody(req);
      const config = configManager.saveAutoPublishConfig({
        accountId: params.accountId,
        ...body,
      });
      json(res, { success: true, data: config });
    },

    // ============ Publish Action ============
    'POST:/ops-console/api/publish/now': async (req, res) => {
      const body = await parseBody(req);
      // 创建发布任务
      const task = scheduler.createTask({
        type: 'publish_xiaohongshu',
        title: '发布小红书图文',
        description: body.title,
        input: {
          accountId: body.accountId,
          title: body.title,
          content: body.content,
          images: body.images || [],
          tags: body.tags || [],
        },
        priority: 'high',
      });
      json(res, { success: true, data: task, message: '发布任务已创建，请查看任务列表' });
    },

    // ============ Login Status ============
    'GET:/ops-console/api/login/status/:accountId': async (req, res, params) => {
      // 检查Cookie是否存在
      const cookie = configManager.getAccountCookie(params.accountId);
      json(res, { 
        success: true, 
        data: { 
          loggedIn: !!cookie,
          message: cookie ? '已登录' : '未登录，请扫码登录'
        } 
      });
    },
    'POST:/ops-console/api/login/cookie': async (req, res) => {
      const body = await parseBody(req);
      if (body.accountId && body.cookie) {
        configManager.saveAccountCookie(body.accountId, body.cookie);
        json(res, { success: true, message: 'Cookie已保存' });
      } else {
        json(res, { success: false, error: '缺少accountId或cookie' }, 400);
      }
    },

    // ============ Reports & Logs ============
    'GET:/ops-console/api/reports': async (req, res) => {
      const url = new URL(req.url || '', `http://localhost`);
      const limit = parseInt(url.searchParams.get('limit') || '50');
      json(res, { success: true, data: db.listReports(limit) });
    },
    'GET:/ops-console/api/logs': async (req, res) => {
      const url = new URL(req.url || '', `http://localhost`);
      const limit = parseInt(url.searchParams.get('limit') || '100');
      json(res, { success: true, data: db.listLogs(limit) });
    },
  };

  // 匹配路由
  const matchRoute = (method: string, path: string): { handler: Function; params: Record<string, string> } | null => {
    for (const [route, handler] of Object.entries(routes)) {
      const [routeMethod, ...routeParts] = route.split(':');
      const routePath = routeParts.join(':');
      
      if (routeMethod !== method) continue;
      
      const routeSegments = routePath.split('/');
      const pathSegments = path.split('/');
      
      if (routeSegments.length !== pathSegments.length) continue;
      
      const params: Record<string, string> = {};
      let match = true;
      
      for (let i = 0; i < routeSegments.length; i++) {
        if (routeSegments[i].startsWith(':')) {
          params[routeSegments[i].slice(1)] = pathSegments[i];
        } else if (routeSegments[i] !== pathSegments[i]) {
          match = false;
          break;
        }
      }
      
      if (match) return { handler, params };
    }
    return null;
  };

  // 创建服务器
  const server = createServer(async (req, res) => {
    const method = req.method || 'GET';
    const url = new URL(req.url || '', `http://localhost`);
    const path = url.pathname;

    console.log(`${method} ${path}`);

    // CORS预检
    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    // API路由
    const matched = matchRoute(method, path);
    if (matched) {
      await matched.handler(req, res, matched.params);
      return;
    }

    // 静态文件
    let filePath = path === '/ops-console' || path === '/ops-console/' 
      ? '/ops-console/index.html' 
      : path;

    if (filePath.startsWith('/ops-console/')) {
      const staticPath = join(WEB_DIR, filePath.replace('/ops-console/', ''));
      if (existsSync(staticPath)) {
        const content = readFileSync(staticPath);
        const ext = staticPath.split('.').pop() || 'html';
        const mimeTypes: Record<string, string> = {
          html: 'text/html',
          js: 'application/javascript',
          css: 'text/css',
          json: 'application/json',
          png: 'image/png',
          jpg: 'image/jpeg',
          svg: 'image/svg+xml',
        };
        res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
        res.end(content);
        return;
      }
    }

    json(res, { success: false, error: 'Not found' }, 404);
  });

  server.listen(PORT, () => {
    console.log('');
    console.log('🦞 运营多Agent管控台 后端服务器已启动');
    console.log('');
    console.log(`   API地址: http://localhost:${PORT}/ops-console/api/`);
    console.log(`   管控台:  http://localhost:${PORT}/ops-console/`);
    console.log('');
    console.log('   核心功能:');
    console.log('   - 多Agent管理 (Supervisor + 专业Agent)');
    console.log('   - 小红书账号配置');
    console.log('   - 自动发布配置');
    console.log('   - 任务队列管理');
    console.log('');
    console.log('   快速开始:');
    console.log('   1. 访问管控台进行配置');
    console.log('   2. 扫码登录小红书账号');
    console.log('   3. 设置发布间隔和内容方向');
    console.log('   4. 启动自动发布');
    console.log('');
  });
}

main().catch(console.error);
