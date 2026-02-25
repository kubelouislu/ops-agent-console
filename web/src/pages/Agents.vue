<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">Agents 管理</h1>
      <button class="btn btn-primary" @click="showCreate = true">
        ➕ 新建Agent
      </button>
    </div>

    <div v-if="loading" class="loading"><div class="spinner"></div></div>

    <div v-else class="grid grid-2">
      <div v-for="agent in agents" :key="agent.config.id" class="agent-card" :class="agent.status">
        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div class="agent-name">{{ agent.config.name }}</div>
          <span class="status" :class="'status-' + agent.status">
            {{ statusText(agent.status) }}
          </span>
        </div>
        <div class="agent-role">{{ roleText(agent.config.role) }}</div>
        <div style="font-size: 13px; color: var(--text-light); margin-top: 8px;">
          模型: {{ agent.config.model }}
        </div>
        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button class="btn btn-small btn-secondary" @click="editAgent(agent)">编辑</button>
          <button class="btn btn-small btn-secondary" @click="toggleAgent(agent)">
            {{ agent.config.enabled ? '禁用' : '启用' }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="agents.length === 0 && !loading" class="empty">
      <p>暂无Agent</p>
      <button class="btn btn-primary" style="margin-top: 16px;" @click="initAgents">
        初始化默认Agent
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const loading = ref(true)
const agents = ref<any[]>([])
const showCreate = ref(false)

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

const fetchData = async () => {
  loading.value = true
  try {
    const res = await fetch('/ops-console/api/agents').then(r => r.json())
    if (res.success) {
      agents.value = res.data
    }
  } catch (e) {
    console.error('Failed to fetch agents:', e)
  }
  loading.value = false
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

const editAgent = (agent: any) => {
  alert('编辑功能开发中...')
}

const toggleAgent = async (agent: any) => {
  try {
    const res = await fetch(`/ops-console/api/agents/${agent.config.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !agent.config.enabled }),
    }).then(r => r.json())
    if (res.success) {
      fetchData()
    }
  } catch (e) {
    console.error('Failed to toggle agent:', e)
  }
}

onMounted(() => {
  fetchData()
})
</script>
