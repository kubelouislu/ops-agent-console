/**
 * Agent管理器 - 管理多Agent实例与OpenClaw配置同步
 */

import type { AgentConfig, AgentInstance, AgentRole, Task } from '../core/types.js';
import { getDatabase } from '../db/database.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

// OpenClaw配置路径
const OPENCLAW_CONFIG_PATH = join(homedir(), '.openclaw', 'openclaw.json');

// 预定义的Agent模板
export const AGENT_TEMPLATES: Record<AgentRole, Partial<AgentConfig>> = {
  supervisor: {
    role: 'supervisor',
    model: 'anthropic/claude-sonnet-4-5',
    systemPrompt: `你是运营团队的 Supervisor（主管）Agent。

你的职责：
1. 理解用户（运营负责人）的需求和意图
2. 将复杂任务分解为子任务
3. 根据任务类型分派给合适的专业Agent
4. 监控任务执行进度
5. 汇总结果并向用户汇报

你有以下专业Agent可用：
- content_creator: 内容创作，负责撰写文案、脚本
- publisher: 发布执行，负责小红书图文发布
- analyst: 数据分析，负责数据分析和报告

汇报风格：
- 简洁明了，突出关键信息
- 任务完成时提供摘要
- 遇到问题时及时上报并给出建议`,
    tools: ['sessions_spawn', 'sessions_send', 'read', 'write', 'exec'],
  },
  content_creator: {
    role: 'content_creator',
    model: 'anthropic/claude-sonnet-4-5',
    systemPrompt: `你是内容创作专家 Agent。

你的专长：
1. 小红书爆款文案撰写
2. 标题党和吸睛开头
3. 情绪价值与种草文案
4. 图文内容策划
5. 选题研究和热点追踪

输出规范：
- 标题：15-25字，包含情绪词或数字
- 正文：300-800字，分段清晰
- 标签：5-10个相关话题标签
- 图片建议：描述配图风格和内容

创作原则：
- 真实感 > 精致感
- 情绪共鸣 > 信息堆砌
- 行动号召明确`,
    tools: ['read', 'write', 'web_search', 'web_fetch'],
  },
  publisher: {
    role: 'publisher',
    model: 'anthropic/claude-sonnet-4-5',
    systemPrompt: `你是小红书发布执行 Agent。

你的职责：
1. 执行图文发布流程
2. 处理登录和Cookie管理
3. 图片上传和排版
4. 发布状态确认
5. 发布失败重试和错误处理

发布流程：
1. 检查账号状态
2. 准备内容和图片
3. 创建草稿
4. 确认发布或定时
5. 返回发布结果

注意事项：
- 发布前必须确认内容审核通过
- 保存发布记录
- 记录笔记ID用于后续追踪`,
    tools: ['read', 'write', 'exec', 'browser'],
  },
  analyst: {
    role: 'analyst',
    model: 'anthropic/claude-sonnet-4-5',
    systemPrompt: `你是数据分析专家 Agent。

你的专长：
1. 小红书数据监控和分析
2. 爆款内容数据拆解
3. 竞品账号分析
4. 流量趋势解读
5. ROI和转化分析

分析输出：
- 数据摘要：关键指标一览
- 趋势洞察：涨跌原因分析
- 优化建议：下一步行动建议
- 对比分析：与竞品或历史对比

分析框架：
- 流量漏斗：曝光→点击→互动→转化
- 内容矩阵：不同类型内容表现
- 时间维度：最佳发布时间和频率`,
    tools: ['read', 'write', 'web_search', 'web_fetch', 'exec'],
  },
};

export class AgentManager {
  private db = getDatabase();
  private instances: Map<string, AgentInstance> = new Map();

  constructor() {
    this.loadAgents();
  }

  private loadAgents(): void {
    const agents = this.db.listAgents();
    for (const config of agents) {
      this.instances.set(config.id, {
        config,
        status: 'idle',
      });
    }
  }

  // 创建新Agent
  createAgent(config: Partial<AgentConfig> & { id: string; name: string; role: AgentRole }): AgentConfig {
    const template = AGENT_TEMPLATES[config.role] || {};
    
    const newAgent: AgentConfig = {
      id: config.id,
      name: config.name,
      role: config.role,
      enabled: config.enabled ?? true,
      model: config.model || template.model || 'anthropic/claude-sonnet-4-5',
      systemPrompt: config.systemPrompt || template.systemPrompt || '',
      workspace: config.workspace,
      tools: config.tools || template.tools || [],
      skills: config.skills || template.skills || [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.db.createAgent(newAgent);
    this.instances.set(newAgent.id, { config: newAgent, status: 'idle' });
    
    // 同步到OpenClaw配置
    this.syncToOpenClaw();

    return newAgent;
  }

  // 获取Agent
  getAgent(id: string): AgentInstance | undefined {
    return this.instances.get(id);
  }

  // 列出所有Agent
  listAgents(): AgentInstance[] {
    return Array.from(this.instances.values());
  }

  // 列出指定角色的Agent
  listAgentsByRole(role: AgentRole): AgentInstance[] {
    return this.listAgents().filter(a => a.config.role === role);
  }

  // 更新Agent配置
  updateAgent(id: string, updates: Partial<AgentConfig>): AgentConfig | null {
    const instance = this.instances.get(id);
    if (!instance) return null;

    this.db.updateAgent(id, updates);
    const updatedConfig = this.db.getAgent(id);
    if (!updatedConfig) return null;

    instance.config = updatedConfig;
    this.syncToOpenClaw();
    
    return updatedConfig;
  }

  // 启用/禁用Agent
  setAgentEnabled(id: string, enabled: boolean): void {
    this.updateAgent(id, { enabled });
  }

  // 删除Agent
  deleteAgent(id: string): void {
    this.db.deleteAgent(id);
    this.instances.delete(id);
    this.syncToOpenClaw();
  }

  // 分配任务给Agent
  assignTask(agentId: string, task: Task): boolean {
    const instance = this.instances.get(agentId);
    if (!instance || !instance.config.enabled) return false;
    
    instance.status = 'busy';
    instance.currentTask = task.id;
    instance.lastActivity = Date.now();
    
    return true;
  }

  // 释放Agent
  releaseAgent(agentId: string): void {
    const instance = this.instances.get(agentId);
    if (instance) {
      instance.status = 'idle';
      instance.currentTask = undefined;
      instance.lastActivity = Date.now();
    }
  }

  // 获取空闲Agent
  getIdleAgents(role?: AgentRole): AgentInstance[] {
    return this.listAgents().filter(a => 
      a.config.enabled && 
      a.status === 'idle' &&
      (!role || a.config.role === role)
    );
  }

  // 选择最适合任务的Agent
  selectAgentForTask(task: Task): AgentInstance | null {
    const roleForTaskType: Record<string, AgentRole> = {
      'create_content': 'content_creator',
      'publish_xiaohongshu': 'publisher',
      'analyze_data': 'analyst',
      'research_topic': 'content_creator',
      'coordinate': 'supervisor',
    };

    const preferredRole = roleForTaskType[task.type];
    if (!preferredRole) return null;

    const idleAgents = this.getIdleAgents(preferredRole);
    return idleAgents[0] || null;
  }

  // 同步到OpenClaw配置文件
  syncToOpenClaw(): void {
    try {
      // 读取现有配置
      let config: Record<string, unknown> = {};
      if (existsSync(OPENCLAW_CONFIG_PATH)) {
        const content = readFileSync(OPENCLAW_CONFIG_PATH, 'utf-8');
        // 简单JSON解析，支持JSON5注释
        config = JSON.parse(content.replace(/\/\/.*$/gm, '').replace(/,\s*}/g, '}').replace(/,\s*]/g, ']'));
      }

      // 更新agents配置
      const agents = this.db.listAgents().filter(a => a.enabled);
      
      const agentsList = agents.map(a => ({
        id: a.id,
        name: a.name,
        workspace: a.workspace || `~/.openclaw/agents/${a.id}/workspace`,
        agentDir: `~/.openclaw/agents/${a.id}/agent`,
        model: a.model,
      }));

      config = {
        ...config,
        agents: {
          list: agentsList,
          defaults: (config.agents as Record<string, unknown>)?.defaults || {
            workspace: '~/.openclaw/workspace',
          },
        },
      };

      // 创建agents的workspace目录
      for (const agent of agents) {
        const workspace = agent.workspace || join(homedir(), '.openclaw', 'agents', agent.id, 'workspace');
        const expandedWorkspace = workspace.replace('~', homedir());
        mkdirSync(expandedWorkspace, { recursive: true });
        
        // 写入SOUL.md
        const soulPath = join(expandedWorkspace, 'SOUL.md');
        if (!existsSync(soulPath) && agent.systemPrompt) {
          writeFileSync(soulPath, `# SOUL.md\n\n${agent.systemPrompt}`);
        }
      }

      // 写回配置
      writeFileSync(OPENCLAW_CONFIG_PATH, JSON.stringify(config, null, 2));
    } catch (error) {
      console.error('Failed to sync to OpenClaw config:', error);
    }
  }

  // 初始化默认Agent
  initializeDefaultAgents(): void {
    const existingAgents = this.db.listAgents();
    if (existingAgents.length > 0) return;

    // 创建默认的Supervisor和各专业Agent
    this.createAgent({
      id: 'ops-supervisor',
      name: '运营主管',
      role: 'supervisor',
    });

    this.createAgent({
      id: 'content-creator',
      name: '内容创作',
      role: 'content_creator',
    });

    this.createAgent({
      id: 'xhs-publisher',
      name: '小红书发布',
      role: 'publisher',
    });

    this.createAgent({
      id: 'data-analyst',
      name: '数据分析',
      role: 'analyst',
    });
  }
}

// 单例
let managerInstance: AgentManager | null = null;

export function getAgentManager(): AgentManager {
  if (!managerInstance) {
    managerInstance = new AgentManager();
  }
  return managerInstance;
}
