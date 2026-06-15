<template>
  <aside class="sidebar">
    <div class="sidebar-header">
      <h1>求职管理</h1>
      <p>Job Tracker</p>
    </div>
    <nav class="sidebar-nav">
      <router-link v-for="item in navItems" :key="item.path"
        :to="item.path" class="nav-item"
        :class="{ active: $route.path === item.path }">
        <span class="icon">{{ item.icon }}</span>
        <span>{{ item.label }}</span>
      </router-link>
    </nav>
    <div style="padding:12px 16px;font-size:11px;color:#4b5563;border-top:1px solid #1f2937;">
      {{ totalApps }} 条投递记录
    </div>
  </aside>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useAppStore } from '../stores/appStore'

const store = useAppStore()
const totalApps = computed(() => store.stats?.total ?? 0)

onMounted(async () => {
  try { await store.loadStats() } catch {}
})

const navItems = [
  { path: '/', label: '仪表盘', icon: '📊' },
  { path: '/kanban', label: '看板', icon: '📋' },
  { path: '/table', label: '列表', icon: '📄' },
  { path: '/stats', label: '统计', icon: '📈' },
  { path: '/resume', label: '简历', icon: '📝' },
  { path: '/edit', label: '新增投递', icon: '➕' }
]
</script>
