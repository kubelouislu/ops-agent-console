<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">📕 小红书管理</h1>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">账号管理</h3>
          <button class="btn btn-small btn-primary">添加账号</button>
        </div>
        <div v-if="accounts.length === 0" class="empty">
          暂无账号
        </div>
        <div v-else>
          <div v-for="account in accounts" :key="account.id" style="padding: 12px 0; border-bottom: 1px solid var(--border);">
            <div style="font-weight: 500;">{{ account.name }}</div>
            <div style="font-size: 13px; color: var(--text-light);">
              发布: {{ account.publishCount }}篇
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">帖子管理</h3>
          <button class="btn btn-small btn-primary">新建帖子</button>
        </div>
        <div v-if="posts.length === 0" class="empty">
          暂无帖子
        </div>
        <div v-else>
          <div v-for="post in posts" :key="post.id" style="padding: 12px 0; border-bottom: 1px solid var(--border);">
            <div style="font-weight: 500;">{{ post.title || '无标题' }}</div>
            <div style="font-size: 13px; color: var(--text-light); display: flex; justify-content: space-between;">
              <span>{{ post.status }}</span>
              <span>❤️ {{ post.likeCount }} 👁️ {{ post.viewCount }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const accounts = ref<any[]>([])
const posts = ref<any[]>([])

const fetchData = async () => {
  try {
    const [accountsRes, postsRes] = await Promise.all([
      fetch('/ops-console/api/xiaohongshu/accounts').then(r => r.json()),
      fetch('/ops-console/api/xiaohongshu/posts').then(r => r.json()),
    ])
    if (accountsRes.success) accounts.value = accountsRes.data
    if (postsRes.success) posts.value = postsRes.data
  } catch (e) {
    console.error('Failed to fetch data:', e)
  }
}

onMounted(() => {
  fetchData()
})
</script>
