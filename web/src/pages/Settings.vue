<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">⚙️ 系统设置</h1>
    </div>

    <!-- 账号配置 -->
    <div class="card" style="margin-bottom: 24px;">
      <div class="card-header">
        <h3 class="card-title">📱 小红书账号</h3>
      </div>
      
      <div v-if="accounts.length === 0" class="empty">
        暂无账号
      </div>
      
      <div v-else>
        <div v-for="account in accounts" :key="account.id" style="padding: 16px 0; border-bottom: 1px solid var(--border);">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div>
              <div style="font-weight: 600; font-size: 16px;">{{ account.name }}</div>
              <div style="font-size: 13px; color: var(--text-light);">
                发布: {{ account.publishCount }}篇
              </div>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-small btn-secondary" @click="showLogin(account)">
                {{ account.cookie ? '✅ 已登录' : '🔑 登录' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 发布配置 -->
    <div class="card" style="margin-bottom: 24px;">
      <div class="card-header">
        <h3 class="card-title">🚀 自动发布配置</h3>
      </div>

      <div v-if="!selectedAccount" class="empty">
        请先选择一个账号
      </div>

      <div v-else>
        <div style="display: grid; gap: 20px;">
          <!-- 开关 -->
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div>
              <div style="font-weight: 500;">启用自动发布</div>
              <div style="font-size: 13px; color: var(--text-light);">开启后将按设定间隔自动发布内容</div>
            </div>
            <label class="switch">
              <input type="checkbox" v-model="config.enabled" @change="saveConfig">
              <span class="slider"></span>
            </label>
          </div>

          <!-- 发布间隔 -->
          <div>
            <label style="font-weight: 500; display: block; margin-bottom: 8px;">
              发布间隔 (分钟)
            </label>
            <input type="number" class="input" v-model.number="config.publishIntervalMinutes" 
                   min="10" max="1440" @change="saveConfig" style="max-width: 150px;">
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
              建议 30-120 分钟，避免发布过于频繁
            </div>
          </div>

          <!-- 内容方向 -->
          <div>
            <label style="font-weight: 500; display: block; margin-bottom: 8px;">
              内容方向
            </label>
            <textarea class="input" v-model="config.contentDirection" @change="saveConfig"
                      placeholder="例如：猫咪科普、宠物护理知识、猫咪行为解读..."
                      style="min-height: 80px;"></textarea>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">
              描述你想发布的内容方向，AI会根据这个方向自动生成内容
            </div>
          </div>

          <!-- 自动回复 -->
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div>
              <div style="font-weight: 500;">自动回复评论</div>
              <div style="font-size: 13px; color: var(--text-light);">AI自动生成评论回复</div>
            </div>
            <label class="switch">
              <input type="checkbox" v-model="config.autoReplyComments" @change="saveConfig">
              <span class="slider"></span>
            </label>
          </div>

          <!-- 回复模板 -->
          <div v-if="config.autoReplyComments">
            <label style="font-weight: 500; display: block; margin-bottom: 8px;">
              回复模板 (每行一个)
            </label>
            <textarea class="input" v-model="replyTemplatesText" @change="saveConfig"
                      placeholder="感谢支持，欢迎关注～&#10;感谢认可！会继续分享～&#10;有问题可以问我哦～"
                      style="min-height: 100px;"></textarea>
          </div>

          <!-- 下次发布时间 -->
          <div v-if="config.enabled && config.nextPublishTime" style="padding: 12px; background: var(--bg); border-radius: 8px;">
            <div style="font-size: 13px; color: var(--text-light);">
              下次发布时间: {{ formatTime(config.nextPublishTime) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 手动发布 -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📝 手动发布</h3>
      </div>

      <div style="display: grid; gap: 16px;">
        <div>
          <label style="font-weight: 500; display: block; margin-bottom: 8px;">标题</label>
          <input type="text" class="input" v-model="manualPublish.title" 
                 placeholder="5-20字，吸引眼球" maxlength="20">
        </div>
        <div>
          <label style="font-weight: 500; display: block; margin-bottom: 8px;">正文</label>
          <textarea class="input" v-model="manualPublish.content"
                    placeholder="300-1000字，建议分段清晰" style="min-height: 150px;"></textarea>
        </div>
        <div>
          <label style="font-weight: 500; display: block; margin-bottom: 8px;">标签 (逗号分隔)</label>
          <input type="text" class="input" v-model="manualPublish.tagsText"
                 placeholder="猫咪科普,养猫知识,宠物">
        </div>
        <div style="display: flex; gap: 12px;">
          <button class="btn btn-primary" @click="publishNow" :disabled="publishing">
            {{ publishing ? '发布中...' : '🚀 立即发布' }}
          </button>
          <button class="btn btn-secondary" @click="generateContent" :disabled="generating">
            {{ generating ? '生成中...' : '✨ AI生成内容' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 登录弹窗 -->
    <div v-if="loginDialog" class="modal-overlay" @click.self="loginDialog = null">
      <div class="modal">
        <div class="modal-header">
          <h3>🔑 登录小红书账号</h3>
          <button class="btn btn-small btn-secondary" @click="loginDialog = null">✕</button>
        </div>
        <div class="modal-body">
          <div style="margin-bottom: 20px;">
            <p><strong>方式一：扫码登录（推荐）</strong></p>
            <ol style="padding-left: 20px; margin: 12px 0; color: var(--text-light);">
              <li>在Chrome浏览器中打开 <a href="https://creator.xiaohongshu.com" target="_blank">小红书创作者平台</a></li>
              <li>使用小红书APP扫描页面二维码</li>
              <li>登录成功后，按F12打开开发者工具</li>
              <li>进入 Application → Cookies → creator.xiaohongshu.com</li>
              <li>复制所有Cookie内容粘贴到下方</li>
            </ol>
          </div>
          <div>
            <label style="font-weight: 500; display: block; margin-bottom: 8px;">
              Cookie内容
            </label>
            <textarea class="input" v-model="cookieInput" 
                      placeholder="粘贴Cookie内容..."
                      style="min-height: 100px; font-family: monospace; font-size: 12px;"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="loginDialog = null">取消</button>
          <button class="btn btn-primary" @click="saveCookie">保存登录状态</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'

const accounts = ref<any[]>([])
const selectedAccount = ref<string>('')
const config = ref<any>({
  enabled: false,
  publishIntervalMinutes: 60,
  contentDirection: '',
  autoReplyComments: true,
  replyTemplates: [],
  nextPublishTime: null,
})
const replyTemplatesText = ref('')
const loginDialog = ref<any>(null)
const cookieInput = ref('')
const manualPublish = ref({
  title: '',
  content: '',
  tagsText: '',
})
const publishing = ref(false)
const generating = ref(false)

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
}

const fetchData = async () => {
  try {
    const res = await fetch('/ops-console/api/xiaohongshu/accounts').then(r => r.json())
    if (res.success) {
      accounts.value = res.data
      if (accounts.value.length > 0 && !selectedAccount.value) {
        selectedAccount.value = accounts.value[0].id
      }
    }
  } catch (e) {
    console.error('Failed to fetch accounts:', e)
  }
}

const loadConfig = async () => {
  if (!selectedAccount.value) return
  try {
    const res = await fetch(`/ops-console/api/config/${selectedAccount.value}`).then(r => r.json())
    if (res.success && res.data) {
      config.value = res.data
      replyTemplatesText.value = (res.data.replyTemplates || []).join('\n')
    }
  } catch (e) {
    console.error('Failed to load config:', e)
  }
}

const saveConfig = async () => {
  if (!selectedAccount.value) return
  try {
    const templates = replyTemplatesText.value.split('\n').filter((t: string) => t.trim())
    await fetch(`/ops-console/api/config/${selectedAccount.value}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enabled: config.value.enabled,
        publishIntervalMinutes: config.value.publishIntervalMinutes,
        contentDirection: config.value.contentDirection,
        autoReplyComments: config.value.autoReplyComments,
        replyTemplates: templates,
      }),
    })
  } catch (e) {
    console.error('Failed to save config:', e)
  }
}

const showLogin = (account: any) => {
  loginDialog.value = account
  cookieInput.value = ''
}

const saveCookie = async () => {
  if (!loginDialog.value || !cookieInput.value.trim()) return
  
  try {
    await fetch('/ops-console/api/login/cookie', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountId: loginDialog.value.id,
        cookie: cookieInput.value.trim(),
      }),
    }).then(r => r.json())
    
    loginDialog.value = null
    fetchData()
  } catch (e) {
    console.error('Failed to save cookie:', e)
  }
}

const publishNow = async () => {
  if (!manualPublish.value.title || !manualPublish.value.content) {
    alert('请填写标题和正文')
    return
  }
  
  publishing.value = true
  try {
    const res = await fetch('/ops-console/api/publish/now', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountId: selectedAccount.value,
        title: manualPublish.value.title,
        content: manualPublish.value.content,
        tags: manualPublish.value.tagsText.split(',').map((t: string) => t.trim()).filter(Boolean),
      }),
    }).then(r => r.json())
    
    if (res.success) {
      alert('发布任务已创建！请在任务列表查看进度。')
      manualPublish.value = { title: '', content: '', tagsText: '' }
    }
  } catch (e) {
    console.error('Failed to publish:', e)
  }
  publishing.value = false
}

const generateContent = async () => {
  generating.value = true
  try {
    const res = await fetch('/ops-console/api/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `帮我创作一篇小红书内容，方向是：${config.value.contentDirection || '猫咪科普'}`,
      }),
    }).then(r => r.json())
    
    if (res.success) {
      // 这里应该从Agent的输出中获取内容
      alert('内容生成任务已创建，请稍后在任务列表查看结果')
    }
  } catch (e) {
    console.error('Failed to generate:', e)
  }
  generating.value = false
}

watch(selectedAccount, loadConfig)

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.switch {
  position: relative;
  display: inline-block;
  width: 50px;
  height: 28px;
}
.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}
.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .3s;
  border-radius: 28px;
}
.slider:before {
  position: absolute;
  content: "";
  height: 22px;
  width: 22px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: .3s;
  border-radius: 50%;
}
input:checked + .slider {
  background-color: var(--primary);
}
input:checked + .slider:before {
  transform: translateX(22px);
}
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.modal {
  background: var(--card);
  border-radius: 12px;
  width: 500px;
  max-width: 90vw;
  max-height: 80vh;
  overflow: auto;
}
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}
.modal-body {
  padding: 20px;
}
.modal-footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  padding: 16px 20px;
  border-top: 1px solid var(--border);
}
</style>
