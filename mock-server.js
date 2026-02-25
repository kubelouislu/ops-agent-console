/**
 * 简单的Mock服务器 - 用于开发预览
 */

import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import { randomUUID } from 'crypto';

const PORT = 18790;

// 简单的内存存储
const store = {
  agents: [
    { config: { id: 'ops-supervisor', name: '运营主管', role: 'supervisor', enabled: true, model: 'anthropic/claude-sonnet-4-5' }, status: 'idle' },
    { config: { id: 'content-creator', name: '内容创作', role: 'content_creator', enabled: true, model: 'anthropic/claude-sonnet-4-5' }, status: 'idle' },
    { config: { id: 'xhs-publisher', name: '小红书发布', role: 'publisher', enabled: true, model: 'anthropic/claude-sonnet-4-5' }, status: 'busy', currentTask: 'task-002' },
    { config: { id: 'data-analyst', name: '数据分析', role: 'analyst', enabled: true, model: 'anthropic/claude-sonnet-4-5' }, status: 'idle' },
  ],
  tasks: [
    { id: 'task-001', type: 'create_content', title: '创作春季穿搭文案', description: '为小红书创作一篇关于春季穿搭的内容', status: 'completed', assignedAgent: 'content-creator', createdAt: Date.now() - 7200000, completedAt: Date.now() - 3600000 },
    { id: 'task-002', type: 'publish_xiaohongshu', title: '发布小红书图文', description: '发布春季穿搭笔记到小红书', status: 'running', assignedAgent: 'xhs-publisher', createdAt: Date.now() - 1800000, startedAt: Date.now() - 1200000 },
    { id: 'task-003', type: 'analyze_data', title: '分析上周数据', description: '分析账号最近一周的数据表现', status: 'pending', createdAt: Date.now() - 600000 },
    { id: 'task-004', type: 'research_topic', title: '研究护肤热点', description: '研究当前护肤领域的热门话题和趋势', status: 'pending', createdAt: Date.now() - 300000 },
    { id: 'task-005', type: 'create_content', title: '创作护肤分享', description: '基于研究结果创作护肤心得分享', status: 'completed', assignedAgent: 'content-creator', createdAt: Date.now() - 86400000, completedAt: Date.now() - 80000000 },
  ],
  reports: [
    { id: 'r1', agentId: 'ops-supervisor', taskId: 'task-001', type: 'summary', title: '任务计划已创建', content: '创建执行计划：先研究选题热点，再撰写文案内容\n\n包含 2 个子任务', createdAt: Date.now() - 7100000 },
    { id: 'r2', agentId: 'content-creator', taskId: 'task-001', type: 'completion', title: '内容创作完成', content: '已完成春季穿搭文案创作，标题：春季穿搭分享｜5个超实用技巧', createdAt: Date.now() - 3600000 },
    { id: 'r3', agentId: 'xhs-publisher', taskId: 'task-002', type: 'progress', title: '正在发布...', content: '图片上传中 (2/6)', createdAt: Date.now() - 1300000 },
    { id: 'r4', agentId: 'data-analyst', taskId: 'task-005', type: 'completion', title: '数据报告已完成', content: '上周数据分析完成，关键发现：曝光量+23%，互动率+15%', createdAt: Date.now() - 80000000 },
  ],
  logs: [
    { id: 'l1', action: 'task_created', details: '任务创建: 创作春季穿搭文案', level: 'info', timestamp: Date.now() - 7200000 },
    { id: 'l2', action: 'task_assigned', details: '任务分配给 内容创作', level: 'info', timestamp: Date.now() - 7150000 },
    { id: 'l3', action: 'task_started', details: '开始执行: 创作春季穿搭文案', level: 'info', timestamp: Date.now() - 7100000 },
    { id: 'l4', action: 'task_completed', details: '任务完成: 创作春季穿搭文案', level: 'success', timestamp: Date.now() - 3600000 },
    { id: 'l5', action: 'task_created', details: '任务创建: 发布小红书图文', level: 'info', timestamp: Date.now() - 1800000 },
    { id: 'l6', action: 'task_assigned', details: '任务分配给 小红书发布', level: 'info', timestamp: Date.now() - 1750000 },
    { id: 'l7', action: 'task_started', details: '开始执行: 发布小红书图文', level: 'info', timestamp: Date.now() - 1200000 },
    { id: 'l8', action: 'browser_connected', details: '浏览器已连接', level: 'info', timestamp: Date.now() - 1300000 },
    { id: 'l9', action: 'image_upload', details: '图片上传成功: spring-1.jpg', level: 'success', timestamp: Date.now() - 1250000 },
    { id: 'l10', action: 'image_upload', details: '图片上传成功: spring-2.jpg', level: 'success', timestamp: Date.now() - 1200000 },
  ],
  accounts: [
    { id: 'acc1', name: '主账号 - 时尚穿搭', status: 'active', publishCount: 42, lastPublish: Date.now() - 1200000 },
    { id: 'acc2', name: '副账号 - 护肤分享', status: 'active', publishCount: 18, lastPublish: Date.now() - 86400000 },
  ],
  posts: [
    { id: 'p1', accountId: 'acc1', title: '春季穿搭分享｜5个超实用技巧', content: '春天到了，今天来分享几个超实用的穿搭技巧...', status: 'published', likeCount: 128, viewCount: 2340, commentCount: 23, createdAt: Date.now() - 1200000 },
    { id: 'p2', accountId: 'acc1', title: '护肤心得｜敏感肌必看', content: '作为敏感肌，我踩过很多坑...', status: 'draft', likeCount: 0, viewCount: 0, commentCount: 0, createdAt: Date.now() - 3600000 },
    { id: 'p3', accountId: 'acc2', title: '新手化妆入门指南', content: '化妆小白必看！从零开始的化妆教程...', status: 'scheduled', scheduledAt: Date.now() + 3600000, likeCount: 0, viewCount: 0, commentCount: 0, createdAt: Date.now() - 7200000 },
    { id: 'p4', accountId: 'acc1', title: '冬日穿搭合集', content: '冬日保暖又时髦的穿搭方案...', status: 'published', likeCount: 256, viewCount: 4521, commentCount: 45, createdAt: Date.now() - 86400000 },
  ],
};

const server = createServer((req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = req.url || '/';
  console.log(`${req.method} ${url}`);

  // 路由处理
  if (url === '/ops-console/api/agents') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.agents }));
  }
  else if (url === '/ops-console/api/overview') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTasks = store.tasks.filter(t => t.createdAt >= today.getTime());
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      data: {
        totalTasks: todayTasks.length,
        completedTasks: todayTasks.filter(t => t.status === 'completed').length,
        runningTasks: todayTasks.filter(t => t.status === 'running').length,
        pendingTasks: todayTasks.filter(t => t.status === 'pending').length,
        recentReports: store.reports.slice(0, 10),
      }
    }));
  }
  else if (url === '/ops-console/api/tasks') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.tasks }));
  }
  else if (url === '/ops-console/api/logs') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.logs }));
  }
  else if (url === '/ops-console/api/reports') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.reports }));
  }
  else if (url === '/ops-console/api/xiaohongshu/accounts') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.accounts }));
  }
  else if (url === '/ops-console/api/xiaohongshu/posts') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.posts }));
  }
  else if (url === '/ops-console/api/agents/init' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, data: store.agents }));
  }
  else if (url === '/ops-console/api/request' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const data = JSON.parse(body);
      const newTask = {
        id: `task-${randomUUID().slice(0, 8)}`,
        type: 'create_content',
        title: data.text.slice(0, 30),
        description: data.text,
        status: 'pending',
        createdAt: Date.now(),
      };
      store.tasks.unshift(newTask);
      store.logs.unshift({
        id: `l${Date.now()}`,
        action: 'task_created',
        details: `任务创建: ${newTask.title}`,
        level: 'info',
        timestamp: Date.now(),
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: newTask }));
    });
  }
  else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Not found' }));
  }
});

server.listen(PORT, () => {
  console.log(`Mock API server running at http://localhost:${PORT}`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  GET  /ops-console/api/agents`);
  console.log(`  GET  /ops-console/api/overview`);
  console.log(`  GET  /ops-console/api/tasks`);
  console.log(`  GET  /ops-console/api/logs`);
  console.log(`  POST /ops-console/api/request`);
  console.log(`  GET  /ops-console/api/xiaohongshu/accounts`);
  console.log(`  GET  /ops-console/api/xiaohongshu/posts`);
});
