/**
 * 任务调度器 - 管理任务队列和执行
 */

import { randomUUID } from 'crypto';
import type { Task, TaskStatus, TaskType, TaskPriority } from '../core/types.js';
import { getDatabase } from '../db/database.js';
import { getAgentManager } from './manager.js';

export interface TaskCreateInput {
  type: TaskType;
  title: string;
  description?: string;
  priority?: TaskPriority;
  input: Record<string, unknown>;
  parentTaskId?: string;
}

export class TaskScheduler {
  private db = getDatabase();
  private agentManager = getAgentManager();

  // 创建任务
  createTask(input: TaskCreateInput): Task {
    const task: Task = {
      id: `task-${randomUUID()}`,
      type: input.type,
      title: input.title,
      description: input.description || '',
      priority: input.priority || 'normal',
      status: 'pending',
      parentTaskId: input.parentTaskId,
      input: input.input,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.db.createTask(task);
    
    // 记录日志
    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: task.id,
      action: 'task_created',
      details: `任务创建: ${task.title}`,
      level: 'info',
      timestamp: Date.now(),
    });

    return task;
  }

  // 获取任务
  getTask(id: string): Task | null {
    return this.db.getTask(id);
  }

  // 列出任务
  listTasks(filter?: { status?: TaskStatus; agentId?: string; type?: TaskType }): Task[] {
    return this.db.listTasks(filter);
  }

  // 分配任务
  assignTask(taskId: string, agentId?: string): boolean {
    const task = this.db.getTask(taskId);
    if (!task || task.status !== 'pending') return false;

    // 如果没有指定agent，自动选择
    const agent = agentId 
      ? this.agentManager.getAgent(agentId)
      : this.agentManager.selectAgentForTask(task);

    if (!agent) return false;

    // 更新任务状态
    this.db.updateTask(taskId, {
      status: 'assigned',
      assignedAgent: agent.config.id,
    });

    // 标记agent为忙碌
    this.agentManager.assignTask(agent.config.id, task);

    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: taskId,
      agentId: agent.config.id,
      action: 'task_assigned',
      details: `任务分配给 ${agent.config.name}`,
      level: 'info',
      timestamp: Date.now(),
    });

    return true;
  }

  // 开始执行任务
  startTask(taskId: string): boolean {
    const task = this.db.getTask(taskId);
    if (!task || task.status !== 'assigned') return false;

    this.db.updateTask(taskId, {
      status: 'running',
      startedAt: Date.now(),
    });

    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: taskId,
      agentId: task.assignedAgent,
      action: 'task_started',
      details: `开始执行: ${task.title}`,
      level: 'info',
      timestamp: Date.now(),
    });

    return true;
  }

  // 完成任务
  completeTask(taskId: string, output: Record<string, unknown>): boolean {
    const task = this.db.getTask(taskId);
    if (!task || task.status !== 'running') return false;

    this.db.updateTask(taskId, {
      status: 'completed',
      output,
      completedAt: Date.now(),
    });

    // 释放Agent
    if (task.assignedAgent) {
      this.agentManager.releaseAgent(task.assignedAgent);
    }

    // 如果有父任务，检查是否所有子任务都完成
    if (task.parentTaskId) {
      this.checkParentTask(task.parentTaskId);
    }

    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: taskId,
      agentId: task.assignedAgent,
      action: 'task_completed',
      details: `任务完成: ${task.title}`,
      level: 'success',
      timestamp: Date.now(),
    });

    return true;
  }

  // 任务失败
  failTask(taskId: string, error: string): boolean {
    const task = this.db.getTask(taskId);
    if (!task) return false;

    this.db.updateTask(taskId, {
      status: 'failed',
      error,
      completedAt: Date.now(),
    });

    // 释放Agent
    if (task.assignedAgent) {
      this.agentManager.releaseAgent(task.assignedAgent);
    }

    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: taskId,
      agentId: task.assignedAgent,
      action: 'task_failed',
      details: `任务失败: ${error}`,
      level: 'error',
      timestamp: Date.now(),
    });

    return true;
  }

  // 取消任务
  cancelTask(taskId: string): boolean {
    const task = this.db.getTask(taskId);
    if (!task || !['pending', 'assigned'].includes(task.status)) return false;

    this.db.updateTask(taskId, { status: 'cancelled' });

    if (task.assignedAgent) {
      this.agentManager.releaseAgent(task.assignedAgent);
    }

    this.db.createLog({
      id: `log-${randomUUID()}`,
      taskId: taskId,
      action: 'task_cancelled',
      details: `任务取消: ${task.title}`,
      level: 'warning',
      timestamp: Date.now(),
    });

    return true;
  }

  // 添加子任务
  addSubTask(parentTaskId: string, subTask: Task): void {
    const parent = this.db.getTask(parentTaskId);
    if (!parent) return;

    const subTaskIds = [...(parent.subTaskIds || []), subTask.id];
    this.db.updateTask(parentTaskId, { subTaskIds });
  }

  // 检查父任务是否所有子任务都完成
  private checkParentTask(parentTaskId: string): void {
    const parent = this.db.getTask(parentTaskId);
    if (!parent || !parent.subTaskIds || parent.subTaskIds.length === 0) return;

    const subTasks = parent.subTaskIds.map(id => this.db.getTask(id)).filter(Boolean);
    const allCompleted = subTasks.every(t => t?.status === 'completed');
    const anyFailed = subTasks.some(t => t?.status === 'failed');

    if (allCompleted) {
      // 汇总所有子任务的输出
      const outputs = subTasks.reduce((acc, t) => {
        if (t?.output) {
          acc[t.id] = t.output;
        }
        return acc;
      }, {} as Record<string, unknown>);

      this.completeTask(parentTaskId, { subTaskOutputs: outputs });
    } else if (anyFailed) {
      // 如果任一子任务失败，标记父任务也失败
      this.failTask(parentTaskId, '子任务执行失败');
    }
  }

  // 获取待处理任务数量
  getPendingCount(): number {
    return this.db.listTasks({ status: 'pending' }).length;
  }

  // 获取运行中任务数量
  getRunningCount(): number {
    return this.db.listTasks({ status: 'running' }).length;
  }

  // 自动分配所有待处理任务
  autoAssignPending(): number {
    const pendingTasks = this.db.listTasks({ status: 'pending' });
    let assigned = 0;

    for (const task of pendingTasks) {
      if (this.assignTask(task.id)) {
        assigned++;
      }
    }

    return assigned;
  }
}

// 单例
let schedulerInstance: TaskScheduler | null = null;

export function getTaskScheduler(): TaskScheduler {
  if (!schedulerInstance) {
    schedulerInstance = new TaskScheduler();
  }
  return schedulerInstance;
}
