/**
 * Supervisor协调器 - 理解用户需求、分解任务、协调执行、汇报结果
 */

import { randomUUID } from 'crypto';
import type { Task, TaskType, AgentReport } from '../core/types.js';
import { getDatabase } from '../db/database.js';
import { getAgentManager } from './manager.js';
import { getTaskScheduler, type TaskCreateInput } from './scheduler.js';

export interface UserRequest {
  text: string;
  context?: Record<string, unknown>;
}

export interface TaskPlan {
  mainTask: Task;
  subTasks: TaskCreateInput[];
  reasoning: string;
}

export class SupervisorCoordinator {
  private db = getDatabase();
  private agentManager = getAgentManager();
  private scheduler = getTaskScheduler();

  // 解析用户请求，判断任务类型
  parseUserRequest(request: UserRequest): { taskType: TaskType; title: string; description: string } {
    const text = request.text.toLowerCase();
    
    // 关键词匹配
    if (text.includes('发布') || text.includes('发小红书') || text.includes('推送')) {
      return {
        taskType: 'publish_xiaohongshu',
        title: '发布小红书图文',
        description: request.text,
      };
    }
    
    if (text.includes('写') || text.includes('创作') || text.includes('文案') || text.includes('内容')) {
      return {
        taskType: 'create_content',
        title: '内容创作',
        description: request.text,
      };
    }
    
    if (text.includes('分析') || text.includes('数据') || text.includes('报告') || text.includes('统计')) {
      return {
        taskType: 'analyze_data',
        title: '数据分析',
        description: request.text,
      };
    }
    
    if (text.includes('研究') || text.includes('选题') || text.includes('调研') || text.includes('热点')) {
      return {
        taskType: 'research_topic',
        title: '选题研究',
        description: request.text,
      };
    }

    // 默认为协调任务
    return {
      taskType: 'coordinate',
      title: '综合任务',
      description: request.text,
    };
  }

  // 创建执行计划
  createExecutionPlan(request: UserRequest): TaskPlan {
    const { taskType, title, description } = this.parseUserRequest(request);
    
    const mainTask: Task = {
      id: `task-${randomUUID()}`,
      type: 'coordinate',
      title: title,
      description: description,
      priority: 'normal',
      status: 'pending',
      input: { originalRequest: request.text, context: request.context },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const subTasks: TaskCreateInput[] = [];
    let reasoning = '';

    switch (taskType) {
      case 'create_content':
        // 内容创作流程：研究 -> 创作 -> 审核
        subTasks.push({
          type: 'research_topic',
          title: '选题研究',
          description: `为"${title}"研究相关选题和热点`,
          input: { topic: request.text },
        });
        subTasks.push({
          type: 'create_content',
          title: '撰写内容',
          description: '根据研究结果创作内容',
          input: { topic: request.text },
          priority: 'high',
        });
        reasoning = '内容创作流程：先研究选题热点，再撰写文案内容';
        break;

      case 'publish_xiaohongshu':
        // 发布流程：检查内容 -> 发布
        subTasks.push({
          type: 'create_content',
          title: '准备发布内容',
          description: '检查或生成发布所需的文案和图片',
          input: { forPublish: true },
        });
        subTasks.push({
          type: 'publish_xiaohongshu',
          title: '执行发布',
          description: '在小红书平台发布图文',
          input: { accountId: request.context?.accountId },
          priority: 'high',
        });
        reasoning = '发布流程：先准备内容，再执行发布';
        break;

      case 'analyze_data':
        subTasks.push({
          type: 'analyze_data',
          title: '数据分析',
          description: description,
          input: { query: request.text },
        });
        reasoning = '单一分析任务，直接执行';
        break;

      case 'research_topic':
        subTasks.push({
          type: 'research_topic',
          title: '选题研究',
          description: description,
          input: { query: request.text },
        });
        reasoning = '单一研究任务，直接执行';
        break;

      default:
        // 复杂协调任务，需要更详细的分解
        reasoning = '综合任务，需要进一步了解具体需求';
        break;
    }

    return { mainTask, subTasks, reasoning };
  }

  // 执行计划
  async executePlan(plan: TaskPlan): Promise<Task> {
    // 创建主任务
    this.db.createTask(plan.mainTask);

    // 创建子任务并关联
    const subTaskIds: string[] = [];
    for (const subTaskInput of plan.subTasks) {
      const subTask = this.scheduler.createTask({
        ...subTaskInput,
        parentTaskId: plan.mainTask.id,
      });
      subTaskIds.push(subTask.id);
    }

    // 更新主任务的子任务列表
    this.db.updateTask(plan.mainTask.id, { subTaskIds });

    // 记录执行计划
    this.createReport({
      id: `report-${randomUUID()}`,
      agentId: 'ops-supervisor',
      taskId: plan.mainTask.id,
      type: 'progress',
      title: '任务计划已创建',
      content: `创建执行计划：${plan.reasoning}\n\n包含 ${subTaskIds.length} 个子任务`,
      metadata: { subTaskIds },
      createdAt: Date.now(),
    });

    // 自动分配子任务
    this.scheduler.autoAssignPending();

    return this.db.getTask(plan.mainTask.id)!;
  }

  // 处理用户请求（主入口）
  async handleUserRequest(request: UserRequest): Promise<Task> {
    // 1. 解析请求
    const plan = this.createExecutionPlan(request);

    // 2. 执行计划
    const task = await this.executePlan(plan);

    // 3. 汇报
    this.reportToUser({
      type: 'summary',
      title: '已接收任务',
      content: `已创建任务"${task.title}"，包含 ${(task.subTaskIds || []).length} 个子任务。正在执行中...`,
      taskId: task.id,
    });

    return task;
  }

  // 汇报给用户
  reportToUser(report: { type: AgentReport['type']; title: string; content: string; taskId: string }): void {
    this.createReport({
      id: `report-${randomUUID()}`,
      agentId: 'ops-supervisor',
      taskId: report.taskId,
      type: report.type,
      title: report.title,
      content: report.content,
      createdAt: Date.now(),
    });
  }

  // 创建汇报
  private createReport(report: AgentReport): void {
    this.db.createReport(report);
  }

  // 获取任务进度
  getTaskProgress(taskId: string): {
    task: Task | null;
    subTasks: Task[];
    latestReports: AgentReport[];
  } {
    const task = this.db.getTask(taskId);
    const subTasks = (task?.subTaskIds || [])
      .map(id => this.db.getTask(id))
      .filter(Boolean) as Task[];

    const reports = this.db.listReports(20).filter(r => r.taskId === taskId);

    return { task, subTasks, latestReports: reports };
  }

  // 获取今日概览
  getTodayOverview(): {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    runningTasks: number;
    failedTasks: number;
    recentReports: AgentReport[];
  } {
    const allTasks = this.db.listTasks();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.getTime();

    const todayTasks = allTasks.filter(t => t.createdAt >= todayStart);

    return {
      totalTasks: todayTasks.length,
      completedTasks: todayTasks.filter(t => t.status === 'completed').length,
      pendingTasks: todayTasks.filter(t => t.status === 'pending').length,
      runningTasks: todayTasks.filter(t => t.status === 'running').length,
      failedTasks: todayTasks.filter(t => t.status === 'failed').length,
      recentReports: this.db.listReports(10),
    };
  }
}

// 单例
let coordinatorInstance: SupervisorCoordinator | null = null;

export function getSupervisorCoordinator(): SupervisorCoordinator {
  if (!coordinatorInstance) {
    coordinatorInstance = new SupervisorCoordinator();
  }
  return coordinatorInstance;
}
