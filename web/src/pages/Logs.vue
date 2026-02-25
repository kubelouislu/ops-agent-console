<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">活动日志</h1>
      <button class="btn btn-secondary" @click="fetchData">🔄 刷新</button>
    </div>

    <div class="card">
      <div v-if="loading" class="loading"><div class="spinner"></div></div>
      <div v-else-if="logs.length === 0" class="empty">
        暂无日志
      </div>
      <div v-else>
        <div v-for="log in logs" :key="log.id" class="log-item" :class="'log-' + log.level">
          <span class="log-time">{{ formatTime(log.timestamp) }}</span>
          <span class="log-action">{{ log.action }}</span>
          <span class="log-details">- {{ log.details }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const loading = ref(true)
const logs = ref<any[]>([])

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`
}

const fetchData = async () => {
  loading.value = true
  try {
    const res = await fetch('/ops-console/api/logs').then(r => r.json())
    if (res.success) {
      logs.value = res.data
    }
  } catch (e) {
    console.error('Failed to fetch logs:', e)
  }
  loading.value = false
}

onMounted(() => {
  fetchData()
})
</script>
