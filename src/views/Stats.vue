<template>
  <div>
    <div class="page-header">
      <h2>统计分析</h2>
      <div class="flex gap-8">
        <button class="btn btn-secondary" @click="doExport">导出数据</button>
        <button class="btn btn-secondary" @click="triggerImport">导入数据</button>
        <input ref="importInput" type="file" accept=".json" style="display:none" @change="doImport" />
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="label">总投递</div>
        <div class="value" style="color:#4f46e5">{{ s.total }}</div>
      </div>
      <div class="stat-card">
        <div class="label">简历通过率</div>
        <div class="value" style="color:#8b5cf6">{{ screeningRate }}%</div>
        <div class="sub">{{ s.byStatus.screening || 0 }}/{{ s.total }}</div>
      </div>
      <div class="stat-card">
        <div class="label">面试转化率</div>
        <div class="value" style="color:#f59e0b">{{ interviewRate }}%</div>
        <div class="sub">{{ s.byStatus.interview || 0 }}/{{ s.total }}</div>
      </div>
      <div class="stat-card">
        <div class="label">Offer率</div>
        <div class="value" style="color:#059669">{{ s.offerRate }}%</div>
      </div>
    </div>

    <div class="charts-grid">
      <div class="card">
        <div class="card-header">投递趋势</div>
        <div ref="trendRef" class="chart-container"></div>
      </div>
      <div class="card">
        <div class="card-header">渠道分析</div>
        <div ref="channelRef" class="chart-container"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">转化漏斗</div>
      <div ref="funnelRef" class="chart-container" style="height:360px"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useToastStore } from '../stores/toastStore'

const api = window.electronAPI
const toast = useToastStore()
const s = ref({ total: 0, byStatus: {}, interviews: 0, interviewRate: 0, offerRate: 0 })
const trendRef = ref(null)
const channelRef = ref(null)
const funnelRef = ref(null)
const importInput = ref(null)

const screeningRate = computed(() => {
  if (!s.value.total) return 0
  return Math.round(((s.value.byStatus.screening || 0) + (s.value.byStatus.interview || 0) + (s.value.byStatus.offer || 0)) / s.value.total * 100)
})
const interviewRate = computed(() => {
  if (!s.value.total) return 0
  return Math.round(((s.value.byStatus.interview || 0) + (s.value.byStatus.offer || 0)) / s.value.total * 100)
})

function initCharts(timeline, channel, funnel) {
  if (trendRef.value) {
    const c = echarts.init(trendRef.value)
    c.setOption({
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: timeline.map(t => t.date), axisLabel: { fontSize: 11 } },
      yAxis: { type: 'value', minInterval: 1 },
      series: [{
        type: 'line', smooth: true, data: timeline.map(t => t.count),
        areaStyle: { color: 'rgba(79,70,229,.15)' },
        lineStyle: { color: '#4f46e5', width: 2 },
        itemStyle: { color: '#4f46e5' }
      }]
    })
  }

  if (channelRef.value && channel.length > 0) {
    const c = echarts.init(channelRef.value)
    c.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      series: [{
        type: 'pie', radius: ['30%', '60%'],
        label: { formatter: '{b}\n{d}%', fontSize: 11 },
        data: channel, color: ['#4f46e5', '#059669', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6', '#9ca3af']
      }]
    })
  }

  if (funnelRef.value) {
    const c = echarts.init(funnelRef.value)
    c.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c}' },
      series: [{
        type: 'funnel', left: '10%', right: '10%', top: 20, bottom: 20,
        label: { show: true, formatter: '{b} - {c}', fontSize: 13 },
        data: funnel, color: ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981']
      }]
    })
  }
}

async function doExport() {
  try {
    const data = await api.exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `求职投递数据_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('数据导出成功')
  } catch (e) {
    toast.error('导出失败: ' + e.message)
  }
}

function triggerImport() {
  importInput.value?.click()
}

async function doImport(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const data = JSON.parse(text)
    const result = await api.importAll(data)
    toast.success(`导入完成: ${result.applications} 条投递, ${result.interviews} 条面试, ${result.tasks} 个待办`)
    // Reload page data
    s.value = await api.getStats()
    const timeline = await api.getTimelineData()
    const channel = await api.getChannelData()
    const funnel = await api.getFunnelData()
    await nextTick()
    initCharts(timeline, channel, funnel)
  } catch (e) {
    toast.error('导入失败: ' + e.message)
  }
  // Reset input so same file can be re-imported
  e.target.value = ''
}

onMounted(async () => {
  s.value = await api.getStats()
  const timeline = await api.getTimelineData()
  const channel = await api.getChannelData()
  const funnel = await api.getFunnelData()
  await nextTick()
  initCharts(timeline, channel, funnel)
})
</script>
