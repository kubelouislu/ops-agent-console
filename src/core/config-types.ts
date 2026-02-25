/**
 * 自动发布配置类型
 */
export interface AutoPublishConfig {
  id: string;
  accountId: string;
  enabled: boolean;
  publishIntervalMinutes: number;
  contentDirection: string;
  autoReplyComments: boolean;
  replyTemplates: string[];
  lastPublishTime?: number;
  nextPublishTime?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CommentQueue {
  id: string;
  postId: string;
  commentId: string;
  commentText: string;
  commenterName: string;
  status: 'pending' | 'replied' | 'ignored';
  replyText?: string;
  createdAt: number;
  repliedAt?: number;
}

export interface PublishTask {
  id: string;
  accountId: string;
  content: {
    title: string;
    body: string;
    tags: string[];
    images: string[];
  };
  scheduledAt: number;
  status: 'scheduled' | 'publishing' | 'published' | 'failed';
  publishedAt?: number;
  xhsNoteId?: string;
  error?: string;
  createdAt: number;
}
