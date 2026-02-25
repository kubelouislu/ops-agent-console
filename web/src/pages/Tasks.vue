<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">任务列表</h1>
      <button class="btn btn-primary" @click="showCreate = true">
        ✨ 新建任务
      </button>
    </div>

    <div v-if="loading" class="loading"><div class="spinner"></div></div>

    <div v-else>
      <div v-for="task in tasks" :key="task.id" class="task-item">
        <div class="task-icon">{{ taskIcon(task.type) }}</div>
        <div class="task-content">
          <div class="task-title">{{ task.title }}</div>
          <div class="task-meta">
            {{ task.description || '无描述' }}
            <span v-if="task.assignedAgent">· 分配给: {{ task.assignedAgent }}</span>
          </div>
        </div>
        <span class="status" :class="'status-' + task.status">
          {{ statusText(task.status) }}
        </span>
      </div>
    </div>

    <div v-if="tasks.length === 0 && !loading" class="empty">
      暂无任务
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const loading = ref(true)
const tasks = ref<any[]>([])
const showCreate = ref(false)

const taskIcon = (type: string) => {
  const map: Record<string, string> = {
    create_content: '✍️',
    publish_xiaohongshu: '📕',
    analyze_data: '📊',
    research_topic: '🔍',
    coordinate: '🎯',
  }
  return map[type] || '📋'
}

const statusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '待处理',
    assigned: '已分配',
    running: '执行中',
    completed: '已完成',
    failed: '失败',
    cancelled: '已取消',
  }
  return map[status] || status
}

const fetchData = async () => {
  loading.value = true
  try {
    const res = await fetch('/ops-console/api/tasks').then(r => r.json())
    if (res.success) {
      tasks.value = res.data
    }
  } catch (e) {
    console.error('Failed to fetch tasks:', e)
  }
  loading.value = false
}

onMounted(() => {
  fetchData()
})
</script>
