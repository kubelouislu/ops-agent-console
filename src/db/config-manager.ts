/**
 * 自动发布配置管理
 */

import { getDatabase } from './database.js';
import type { AutoPublishConfig, CommentQueue } from '../core/config-types.js';
import { randomUUID } from 'crypto';

interface ConfigRow {
  id: string;
  account_id: string;
  enabled: number;
  publish_interval_minutes: number;
  content_direction: string;
  auto_reply_comments: number;
  reply_templates: string;
  last_publish_time: number | null;
  next_publish_time: number | null;
  created_at: number;
  updated_at: number;
}

interface CommentRow {
  id: string;
  post_id: string;
  comment_id: string;
  comment_text: string;
  commenter_name: string;
  status: string;
  reply_text: string | null;
  created_at: number;
  replied_at: number | null;
}

export class ConfigManager {
  private db = getDatabase();

  // ============ 自动发布配置 ============

  getAutoPublishConfig(accountId: string): AutoPublishConfig | null {
    const row = this.db['db'].prepare(
      'SELECT * FROM auto_publish_config WHERE account_id = ?'
    ).get(accountId) as ConfigRow | undefined;
    
    if (!row) return null;
    
    return {
      id: row.id,
      accountId: row.account_id,
      enabled: !!row.enabled,
      publishIntervalMinutes: row.publish_interval_minutes,
      contentDirection: row.content_direction || '',
      autoReplyComments: !!row.auto_reply_comments,
      replyTemplates: JSON.parse(row.reply_templates || '[]'),
      lastPublishTime: row.last_publish_time || undefined,
      nextPublishTime: row.next_publish_time || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  saveAutoPublishConfig(config: Partial<AutoPublishConfig> & { accountId: string }): AutoPublishConfig {
    const existing = this.getAutoPublishConfig(config.accountId);
    
    if (existing) {
      const updates: Record<string, unknown> = {};
      if (config.enabled !== undefined) updates.enabled = config.enabled ? 1 : 0;
      if (config.publishIntervalMinutes !== undefined) updates.publish_interval_minutes = config.publishIntervalMinutes;
      if (config.contentDirection !== undefined) updates.content_direction = config.contentDirection;
      if (config.autoReplyComments !== undefined) updates.auto_reply_comments = config.autoReplyComments ? 1 : 0;
      if (config.replyTemplates !== undefined) updates.reply_templates = JSON.stringify(config.replyTemplates);
      updates.updated_at = Date.now();

      const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
      const values = [...Object.values(updates), existing.id];
      
      this.db['db'].prepare(`UPDATE auto_publish_config SET ${fields} WHERE id = ?`).run(...values);
      
      return this.getAutoPublishConfig(config.accountId)!;
    } else {
      const newConfig: AutoPublishConfig = {
        id: `config-${randomUUID()}`,
        accountId: config.accountId,
        enabled: config.enabled ?? false,
        publishIntervalMinutes: config.publishIntervalMinutes ?? 60,
        contentDirection: config.contentDirection ?? '',
        autoReplyComments: config.autoReplyComments ?? true,
        replyTemplates: config.replyTemplates ?? [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      this.db['db'].prepare(`
        INSERT INTO auto_publish_config 
        (id, account_id, enabled, publish_interval_minutes, content_direction, auto_reply_comments, reply_templates, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        newConfig.id,
        newConfig.accountId,
        newConfig.enabled ? 1 : 0,
        newConfig.publishIntervalMinutes,
        newConfig.contentDirection,
        newConfig.autoReplyComments ? 1 : 0,
        JSON.stringify(newConfig.replyTemplates),
        newConfig.createdAt,
        newConfig.updatedAt
      );

      return newConfig;
    }
  }

  // ============ 评论队列 ============

  addCommentToQueue(comment: Omit<CommentQueue, 'id' | 'createdAt'>): CommentQueue {
    const newComment: CommentQueue = {
      id: `comment-${randomUUID()}`,
      ...comment,
      createdAt: Date.now(),
    };

    this.db['db'].prepare(`
      INSERT INTO comment_queue (id, post_id, comment_id, comment_text, commenter_name, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      newComment.id,
      newComment.postId,
      newComment.commentId,
      newComment.commentText,
      newComment.commenterName,
      newComment.status,
      newComment.createdAt
    );

    return newComment;
  }

  getPendingComments(limit = 20): CommentQueue[] {
    const rows = this.db['db'].prepare(
      'SELECT * FROM comment_queue WHERE status = ? ORDER BY created_at ASC LIMIT ?'
    ).all('pending', limit) as CommentRow[];
    
    return rows.map(row => ({
      id: row.id,
      postId: row.post_id,
      commentId: row.comment_id,
      commentText: row.comment_text,
      commenterName: row.commenter_name,
      status: row.status as CommentQueue['status'],
      replyText: row.reply_text || undefined,
      createdAt: row.created_at,
      repliedAt: row.replied_at || undefined,
    }));
  }

  markCommentReplied(commentId: string, replyText: string): void {
    this.db['db'].prepare(
      'UPDATE comment_queue SET status = ?, reply_text = ?, replied_at = ? WHERE id = ?'
    ).run('replied', replyText, Date.now(), commentId);
  }

  // ============ 小红书账号Cookie管理 ============

  saveAccountCookie(accountId: string, cookie: string): void {
    this.db['db'].prepare(
      'UPDATE xiaohongshu_accounts SET cookie = ? WHERE id = ?'
    ).run(cookie, accountId);
  }

  getAccountCookie(accountId: string): string | null {
    const row = this.db['db'].prepare(
      'SELECT cookie FROM xiaohongshu_accounts WHERE id = ?'
    ).get(accountId) as { cookie: string | null } | undefined;
    return row?.cookie || null;
  }

  // 更新账号最后发布时间
  updateLastPublishTime(accountId: string): void {
    const config = this.getAutoPublishConfig(accountId);
    const now = Date.now();
    const nextPublish = config ? now + config.publishIntervalMinutes * 60 * 1000 : now + 60 * 60 * 1000;
    
    this.db['db'].prepare(
      'UPDATE auto_publish_config SET last_publish_time = ?, next_publish_time = ?, updated_at = ? WHERE account_id = ?'
    ).run(now, nextPublish, now, accountId);
  }

  // 获取需要发布的账号（到达发布时间）
  getAccountsReadyForPublish(): { accountId: string; config: AutoPublishConfig }[] {
    const now = Date.now();
    const rows = this.db['db'].prepare(
      'SELECT * FROM auto_publish_config WHERE enabled = 1 AND (next_publish_time IS NULL OR next_publish_time <= ?)'
    ).all(now) as ConfigRow[];

    return rows.map(row => ({
      accountId: row.account_id,
      config: this.getAutoPublishConfig(row.account_id)!,
    }));
  }
}

// 单例
let configManagerInstance: ConfigManager | null = null;

export function getConfigManager(): ConfigManager {
  if (!configManagerInstance) {
    configManagerInstance = new ConfigManager();
  }
  return configManagerInstance;
}
