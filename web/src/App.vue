<template>
  <div class="app">
    <nav class="nav">
      <div class="nav-inner">
        <router-link to="/" class="nav-brand">
          <span>🦞</span>
          运营多Agent管控台
        </router-link>
        <div class="nav-links">
          <router-link to="/" class="nav-link" :class="{ active: $route.path === '/' }">
            📊 仪表盘
          </router-link>
          <router-link to="/agents" class="nav-link" :class="{ active: $route.path === '/agents' }">
            🤖 Agents
          </router-link>
          <router-link to="/tasks" class="nav-link" :class="{ active: $route.path === '/tasks' }">
            📋 任务
          </router-link>
          <router-link to="/posts" class="nav-link" :class="{ active: $route.path === '/posts' }">
            📕 小红书
          </router-link>
          <router-link to="/settings" class="nav-link" :class="{ active: $route.path === '/settings' }">
            ⚙️ 设置
          </router-link>
          <router-link to="/logs" class="nav-link" :class="{ active: $route.path === '/logs' }">
            📝 日志
          </router-link>
        </div>
      </div>
    </nav>
    <main class="page">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
</script>
