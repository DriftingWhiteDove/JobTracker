<template>
  <div>
    <Loading v-if="loading" text="加载仪表盘..." />
    <template v-else>
    <div class="page-header">
      <h2>仪表盘</h2>
      <button class="btn btn-primary" @click="$router.push('/edit')">+ 新增投递</button>
    </div>

    <!-- Stat Cards -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="label">总投递</div>
        <div class="value" style="color:#4f46e5">{{ s.total }}</div>
        <div class="sub">累计投递</div>
      </div>
      <div class="stat-card">
        <div class="label">面试邀请</div>
        <div class="value" style="color:#d97706">{{ s.interviews }}</div>
        <div class="sub">面试率 {{ s.interviewRate }}%</div>
      </div>
      <div class="stat-card">
        <div class="label">Offer</div>
        <div class="value" style="color:#059669">{{ s.byStatus.offer || 0 }}</div>
        <div class="sub">Offer率 {{ s.offerRate }}%</div>
      </div>
      <div class="stat-card">
        <div class="label">进行中</div>
        <div class="value" style="color:#2563eb">{{ activeCount }}</div>
        <div class="sub">等待结果中</div>
      </div>
    </div>

    <!-- Charts -->
    <div class="charts-grid">
      <div class="card">
        <div class="card-header">投递状态分布</div>
        <div ref="pieRef" class="chart-container chart-sm"></div>
      </div>
      <div class="card">
        <div class="card-header">投递转化漏斗</div>
        <div ref="funnelRef" class="chart-container chart-sm"></div>
      </div>
    </div>

    <!-- Recent Activity + Upcoming -->
    <div class="charts-grid">
      <div class="card">
        <div class="card-header">最近动态</div>
        <div v-if="recent.length === 0" class="empty-state" style="padding:30px">
          <p>暂无投递记录</p>
          <button class="btn btn-primary mt-16" :disabled="seeding" @click="doSeed" style="margin-top:12px">
            {{ seeding ? '加载中...' : '加载示例数据' }}
          </button>
        </div>
        <div v-else>
          <div v-for="item in recent" :key="item.id"
            class="recent-item" @click="$router.push('/detail/' + item.id)"
            style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #f3f4f6;cursor:pointer;">
            <div>
              <div style="font-weight:500">{{ item.company }} · {{ item.position }}</div>
              <div style="font-size:12px;color:#9ca3af;margin-top:2px">{{ item.updated_at }}</div>
            </div>
            <StatusBadge :status="item.status" />
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">待办事项</div>
        <div v-if="upcomingTasks.length === 0" class="empty-state" style="padding:30px">
          <p>暂无待办</p>
        </div>
        <div v-else>
          <div v-for="t in upcomingTasks" :key="t.id"
            class="task-item" style="cursor:pointer"
            @click="$router.push('/detail/' + t.application_id)">
            <input type="checkbox" class="task-checkbox" :checked="t.completed" @change.stop="toggleTask(t)" />
            <div class="task-title">{{ t.title }}</div>
            <div class="task-due" :class="{ urgent: isUrgent(t.due_date) }">{{ t.due_date }}</div>
          </div>
        </div>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import StatusBadge from '../components/StatusBadge.vue'
import Loading from '../components/Loading.vue'
import { useToastStore } from '../stores/toastStore'

const api = window.electronAPI
const toast = useToastStore()
const s = ref({ total: 0, byStatus: {}, interviews: 0, interviewRate: 0, offerRate: 0 })
const recent = ref([])
const upcomingTasks = ref([])
const pieRef = ref(null)
const funnelRef = ref(null)
const loading = ref(true)
const seeding = ref(false)

const activeCount = computed(() => {
  return (s.value.byStatus.applied || 0) + (s.value.byStatus.screening || 0) + (s.value.byStatus.interview || 0)
})

function isUrgent(date) {
  if (!date) return false
  const days = (new Date(date) - new Date()) / 86400000
  return days < 3
}

async function toggleTask(t) {
  await api.toggleTask(t.id, !t.completed)
  upcomingTasks.value = await api.getUpcomingTasks()
}

async function doSeed() {
  seeding.value = true
  try {
    await api.seedSampleData()
    toast.success('示例数据已加载')
    // Reload everything
    s.value = await api.getStats()
    const funnel = await api.getFunnelData()
    recent.value = await api.getRecentActivity()
    upcomingTasks.value = await api.getUpcomingTasks()
    await nextTick()
    initCharts(s.value, funnel)
  } catch (e) {
    toast.error('加载失败: ' + e.message)
  } finally {
    seeding.value = false
  }
}

function initCharts(stats, funnel) {
  // Pie chart
  if (pieRef.value) {
    const pie = echarts.init(pieRef.value)
    const data = Object.entries(stats.byStatus).map(([k, v]) => ({
      name: ({ pending: '待投递', applied: '已投递', screening: '简历筛选', interview: '面试中', offer: '已拿Offer', rejected: '已拒绝', closed: '已关闭' })[k] || k,
      value: v
    }))
    pie.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [{
        type: 'pie', radius: ['40%', '70%'], avoidLabelOverlap: true,
        label: { show: true, formatter: '{b}\n{d}%', fontSize: 11 },
        emphasis: { label: { show: true, fontSize: 14 } },
        data, color: ['#9ca3af', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6b7280']
      }]
    })
  }

  // Funnel
  if (funnelRef.value) {
    const funnel = echarts.init(funnelRef.value)
    funnel.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c}' },
      series: [{
        type: 'funnel', left: '10%', top: 20, bottom: 20,
        label: { show: true, formatter: '{b} - {c}', fontSize: 12 },
        data: funnel, color: ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981']
      }]
    })
  }
}

onMounted(async () => {
  try {
    s.value = await api.getStats()
    const funnel = await api.getFunnelData()
    recent.value = await api.getRecentActivity()
    upcomingTasks.value = await api.getUpcomingTasks()
    await nextTick()
    initCharts(s.value, funnel)
  } finally {
    loading.value = false
  }
})
</script>
