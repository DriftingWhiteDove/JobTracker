<template>
  <div>
    <div class="page-header">
      <h2>看板</h2>
      <button class="btn btn-primary" @click="$router.push('/edit')">+ 新增投递</button>
    </div>

    <div class="kanban-board">
      <div v-for="col in columns" :key="col.status" class="kanban-column"
        @dragover.prevent="onDragOver($event, col.status)"
        @dragleave="onDragLeave($event)"
        @drop="onDrop($event, col.status)">
        <div class="kanban-column-header">
          <span>{{ col.label }}</span>
          <span class="count">{{ grouped[col.status]?.length || 0 }}</span>
        </div>
        <div class="kanban-list">
          <div v-for="app in (grouped[col.status] || [])" :key="app.id"
            class="kanban-card"
            :class="{ dragging: dragId === app.id }"
            :style="{ borderLeftColor: col.color }"
            draggable="true"
            @dragstart="onDragStart($event, app.id)"
            @dragend="onDragEnd"
            @dblclick="$router.push('/detail/' + app.id)">
            <div class="k-company">{{ app.company }}</div>
            <div class="k-position">{{ app.position }}</div>
            <div class="k-meta">
              <span>{{ formatDate(app.applied_date) }}</span>
              <span v-if="app.channel" class="text-sm">{{ app.channel }}</span>
            </div>
            <div class="k-meta" style="margin-top:2px">
              <span v-if="salaryText(app)" style="color:#059669;font-weight:500">{{ salaryText(app) }}</span>
              <span v-if="hasInterview(app.id)" style="color:#f59e0b">面试已安排</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'

const api = window.electronAPI
const applications = ref([])
const dragId = ref(null)
const interviewStatus = ref({})

const columns = [
  { status: 'pending', label: '待投递', color: '#9ca3af' },
  { status: 'applied', label: '已投递', color: '#3b82f6' },
  { status: 'screening', label: '简历筛选', color: '#8b5cf6' },
  { status: 'interview', label: '面试中', color: '#f59e0b' },
  { status: 'offer', label: '已拿Offer', color: '#10b981' },
  { status: 'rejected', label: '已拒绝', color: '#ef4444' },
  { status: 'closed', label: '已关闭', color: '#6b7280' }
]

const grouped = computed(() => {
  const map = {}
  for (const c of columns) map[c.status] = []
  for (const app of applications.value) {
    if (map[app.status]) map[app.status].push(app)
  }
  return map
})

function formatDate(d) {
  if (!d) return ''
  const days = Math.floor((new Date() - new Date(d)) / 86400000)
  if (days === 0) return '今天'
  if (days === 1) return '昨天'
  return days + '天前'
}

function hasInterview(id) {
  return !!interviewStatus.value[id]
}

function onDragStart(e, id) {
  dragId.value = id
  e.dataTransfer.effectAllowed = 'move'
}

function onDragEnd() {
  dragId.value = null
}

function onDragOver(e, status) {
  e.currentTarget.classList.add('drag-over')
  e.dataTransfer.dropEffect = 'move'
}

function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over')
}

async function onDrop(e, status) {
  e.currentTarget.classList.remove('drag-over')
  if (dragId.value) {
    await api.updateStatus(dragId.value, status)
    await loadData()
  }
  dragId.value = null
}

function salaryText(app) {
  if (app.salary_min && app.salary_max) return `${app.salary_min}k-${app.salary_max}k`
  if (app.salary_min) return `${app.salary_min}k+`
  return ''
}

async function loadData() {
  applications.value = await api.getApplications()
  interviewStatus.value = await api.getInterviewStatus()
}

onMounted(loadData)
</script>
