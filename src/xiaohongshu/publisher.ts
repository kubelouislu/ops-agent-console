/**
 * 小红书发布器 - 通过浏览器自动化实现发布功能
 */

export interface PublishOptions {
  title: string;
  content: string;
  images: string[];
  tags: string[];
  postNow?: boolean;
  scheduledTime?: number;
}

export interface PublishResult {
  success: boolean;
  noteId?: string;
  error?: string;
}

export interface CommentInfo {
  id: string;
  noteId: string;
  userName: string;
  content: string;
  time: string;
}

export class XiaohongshuPublisher {
  private gatewayUrl: string;

  constructor(gatewayUrl: string = 'http://localhost:18789') {
    this.gatewayUrl = gatewayUrl;
  }

  /**
   * 检查登录状态
   * 通过浏览器访问小红书创作者平台，检查是否已登录
   */
  async checkLoginStatus(): Promise<{ loggedIn: boolean; userName?: string }> {
    // 这里需要通过浏览器工具检查登录状态
    // 返回给Agent执行浏览器操作
    return {
      loggedIn: false,
      userName: undefined,
    };
  }

  /**
   * 获取登录二维码
   * 返回二维码图片URL供用户扫描
   */
  async getLoginQRCode(): Promise<{ qrCodeUrl: string; message: string }> {
    // 返回操作指令给Agent
    return {
      qrCodeUrl: 'https://creator.xiaohongshu.com/login',
      message: '请在浏览器中打开小红书创作者平台并扫码登录',
    };
  }

  /**
   * 发布图文笔记
   */
  async publishNote(options: PublishOptions): Promise<PublishResult> {
    // 这里返回发布流程的指令，由Agent通过browser工具执行
    return {
      success: false,
      error: '需要通过浏览器执行',
    };
  }

  /**
   * 获取笔记评论列表
   */
  async getComments(noteId: string): Promise<CommentInfo[]> {
    return [];
  }

  /**
   * 回复评论
   */
  async replyComment(noteId: string, commentId: string, replyText: string): Promise<boolean> {
    return false;
  }
}

// 发布流程指令（供Agent执行）
export const PUBLISH_INSTRUCTIONS = `
## 小红书图文发布流程

### 前置条件
1. 确保Chrome浏览器已安装OpenClaw Browser Relay扩展
2. 确保用户已在小红书创作者平台登录

### 发布步骤

#### 1. 打开发布页面
\`\`\`
URL: https://creator.xiaohongshu.com/publish/publish
等待页面加载完成
\`\`\`

#### 2. 上传图片
\`\`\`
- 找到图片上传区域（通常是一个"上传图片"按钮或拖拽区域）
- 点击上传或模拟拖拽上传
- 支持上传1-18张图片
- 等待每张图片上传完成（显示缩略图）
\`\`\`

#### 3. 填写标题
\`\`\`
- 找到标题输入框（限制5-20字）
- 输入标题文本
\`\`\`

#### 4. 填写正文
\`\`\`
- 找到正文编辑区域
- 输入正文内容（最多1000字）
- 可以添加emoji和换行
\`\`\`

#### 5. 添加话题标签
\`\`\`
- 点击"添加话题"按钮
- 搜索并选择相关话题标签
- 建议添加5-10个标签
\`\`\`

#### 6. 发布设置
\`\`\`
- 选择发布时间：立即发布 或 定时发布
- 检查可见范围设置
\`\`\`

#### 7. 点击发布
\`\`\`
- 点击"发布"按钮
- 等待发布成功提示
- 记录笔记ID（从URL或成功页面获取）
\`\`\`

### 错误处理

1. **登录过期**: 提示用户重新扫码登录
2. **图片上传失败**: 检查格式和大小，重试上传
3. **内容审核不通过**: 根据提示修改敏感词
4. **发布频率限制**: 设置定时发布或等待

### 获取笔记ID

发布成功后，从以下位置获取笔记ID：
- 成功页面的URL中
- 或从"内容管理"页面获取
`;

// 登录流程指令
export const LOGIN_INSTRUCTIONS = `
## 小红书登录流程

### 方式一：扫码登录

1. 打开登录页面
   \`\`\`
   URL: https://creator.xiaohongshu.com/login
   \`\`\`

2. 等待二维码加载完成

3. 提示用户使用小红书APP扫码
   - 打开小红书APP
   - 点击右上角"..." → 扫一扫
   - 扫描页面二维码
   - 在手机上确认登录

4. 等待登录成功
   - 页面自动跳转到创作者平台首页
   - 检测到登录成功后通知用户

### 方式二：Cookie登录（需要用户提供）

如果用户有Cookie，可以直接设置：
\`\`\`
打开开发者工具 → Application → Cookies
设置 xiaohongshu.com 相关Cookie
刷新页面验证登录状态
\`\`\`

### 验证登录状态

登录成功后检查：
- 页面右上角显示用户头像和名称
- 可以访问发布页面
- 可以看到账号数据概览
`;

// 评论回复指令
export const REPLY_INSTRUCTIONS = `
## 评论回复流程

### 1. 打开评论管理页面
\`\`\`
URL: https://creator.xiaohongshu.com/comment
\`\`\`

### 2. 查看评论列表
- 默认显示最新评论
- 可以筛选未回复评论
- 点击评论可查看详情

### 3. 回复评论
\`\`\`
- 找到目标评论
- 点击"回复"按钮
- 输入回复内容
- 点击发送
\`\`\`

### 回复建议

1. **感谢类评论**：感谢支持，欢迎关注～
2. **提问类评论**：认真回答问题
3. **争议类评论**：理性讨论，不激化矛盾
4. **广告类评论**：可以选择忽略或举报

### 注意事项

- 回复要真诚，避免机器感
- 不要过于频繁，避免被判定为刷屏
- 可以引导用户关注和互动
`;
