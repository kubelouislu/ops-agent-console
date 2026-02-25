<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">仪表盘</h1>
      <button class="btn btn-primary" @click="refresh">
        🔄 刷新
      </button>
    </div>

    <!-- 统计卡片 -->
    <div class="grid grid-4" style="margin-bottom: 24px;">
      <div class="stat-card">
        <div class="stat-value">{{ stats.totalTasks }}</div>
        <div class="stat-label">今日任务</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color: var(--success);">{{ stats.completedTasks }}</div>
        <div class="stat-label">已完成</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color: var(--warning);">{{ stats.runningTasks }}</div>
        <div class="stat-label">进行中</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color: var(--info);">{{ stats.pendingTasks }}</div>
        <div class="stat-label">待处理</div>
      </div>
    </div>

    <div class="grid grid-2">
      <!-- Agent状态 -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">🤖 Agent 状态</h3>
        </div>
        <div v-if="loading" class="loading"><div class="spinner"></div></div>
        <div v-else-if="agents.length === 0" class="empty">
          暂无Agent，点击初始化按钮创建默认Agent
        </div>
        <div v-else>
          <div 
            v-for="agent in agents" 
            :key="agent.config.id" 
            class="agent-card"
            :class="agent.status"
            style="margin-bottom: 12px;"
          >
            <div class="agent-name">
              {{ agent.config.name }}
              <span class="status" :class="'status-' + agent.status">
                {{ statusText(agent.status) }}
              </span>
            </div>
            <div class="agent-role">{{ roleText(agent.config.role) }}</div>
            <div v-if="agent.currentTask" style="font-size: 13px; color: var(--text-light);">
              当前任务: {{ agent.currentTask }}
            </div>
          </div>
        </div>
        <button v-if="agents.length === 0" class="btn btn-primary" style="margin-top: 16px;" @click="initAgents">
          初始化默认Agent
        </button>
      </div>

      <!-- 最新汇报 -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">📢 最新汇报</h3>
        </div>
        <div v-if="reports.length === 0" class="empty">
          暂无汇报
        </div>
        <div v-else>
          <div v-for="report in reports" :key="report.id" class="log-item">
            <span class="log-time">{{ formatTime(report.createdAt) }}</span>
            <span class="log-action">{{ report.title }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 快捷操作 -->
    <div class="card" style="margin-top: 24px;">
      <div class="card-header">
        <h3 class="card-title">⚡ 快捷操作</h3>
      </div>
      <div style="display: flex; gap: 12px; flex-wrap: wrap;">
        <button class="btn btn-primary" @click="showCreateTask = true">
          ✨ 创建任务
        </button>
        <button class="btn btn-secondary" @click="autoAssign">
          🎯 自动分配待处理任务
        </button>
        <button class="btn btn-secondary" @click="refresh">
          🔄 刷新状态
        </button>
      </div>
    </div>

    <!-- 创建任务弹窗 -->
    <div v-if="showCreateTask" style="position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000;">
      <div class="card" style="width: 500px; max-width: 90vw;">
        <div class="card-header">
          <h3 class="card-title">创建新任务</h3>
          <button class="btn btn-small btn-secondary" @click="showCreateTask = false">✕</button>
        </div>
        <div style="margin-bottom: 16px;">
          <label style="display: block; margin-bottom: 8px; font-weight: 500;">任务描述</label>
          <textarea class="input" v-model="newTaskText" placeholder="描述你想完成的任务，例如：帮我写一篇关于春季穿搭的小红书"></textarea>
        </div>
        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button class="btn btn-secondary" @click="showCreateTask = false">取消</button>
          <button class="btn btn-primary" @click="createTask">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const loading = ref(true)
const agents = ref<any[]>([])
const reports = ref<any[]>([])
const showCreateTask = ref(false)
const newTaskText = ref('')

const stats = ref({
  totalTasks: 0,
  completedTasks: 0,
  runningTasks: 0,
  pendingTasks: 0,
})

const statusText = (status: string) => {
  const map: Record<string, string> = {
    idle: '空闲',
    busy: '忙碌',
    error: '错误',
    offline: '离线',
  }
  return map[status] || status
}

const roleText = (role: string) => {
  const map: Record<string, string> = {
    supervisor: '主管',
    content_creator: '内容创作',
    publisher: '发布执行',
    analyst: '数据分析',
  }
  return map[role] || role
}

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
}

const fetchData = async () => {
  loading.value = true
  try {
    const [agentsRes, overviewRes] = await Promise.all([
      fetch('/ops-console/api/agents').then(r => r.json()),
      fetch('/ops-console/api/overview').then(r => r.json()),
    ])
    
    if (agentsRes.success) {
      agents.value = agentsRes.data
    }
    if (overviewRes.success) {
      stats.value = {
        totalTasks: overviewRes.data.totalTasks,
        completedTasks: overviewRes.data.completedTasks,
        runningTasks: overviewRes.data.runningTasks,
        pendingTasks: overviewRes.data.pendingTasks,
      }
      reports.value = overviewRes.data.recentReports || []
    }
  } catch (e) {
    console.error('Failed to fetch data:', e)
  }
  loading.value = false
}

const refresh = () => {
  fetchData()
}

const initAgents = async () => {
  try {
    const res = await fetch('/ops-console/api/agents/init', { method: 'POST' }).then(r => r.json())
    if (res.success) {
      agents.value = res.data
    }
  } catch (e) {
    console.error('Failed to init agents:', e)
  }
}

const createTask = async () => {
  if (!newTaskText.value.trim()) return
  
  try {
    const res = await fetch('/ops-console/api/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: newTaskText.value }),
    }).then(r => r.json())
    
    if (res.success) {
      showCreateTask.value = false
      newTaskText.value = ''
      refresh()
    }
  } catch (e) {
    console.error('Failed to create task:', e)
  }
}

const autoAssign = async () => {
  // TODO: implement auto assign
  alert('自动分配功能开发中...')
}

onMounted(() => {
  fetchData()
})
</script>
