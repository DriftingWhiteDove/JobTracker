<template>
  <div>
    <div class="page-header">
      <h2>投递列表</h2>
      <button class="btn btn-primary" @click="$router.push('/edit')">+ 新增投递</button>
    </div>

    <!-- Filters -->
    <div class="filters">
      <input class="form-control" v-model="filters.search" placeholder="搜索公司/职位..." @input="doSearch" style="min-width:200px" />
      <select class="form-control" v-model="filters.status" @change="loadData">
        <option value="all">全部状态</option>
        <option v-for="s in statuses" :key="s.value" :value="s.value">{{ s.label }}</option>
      </select>
      <select class="form-control" v-model="filters.channel" @change="loadData">
        <option value="">全部渠道</option>
        <option v-for="c in channels" :key="c" :value="c">{{ c }}</option>
      </select>
      <span class="text-sm text-muted" style="margin-left:auto">共 {{ applications.length }} 条</span>
    </div>

    <!-- Table -->
    <div class="card" style="padding:0;overflow:auto">
      <table class="data-table">
        <thead>
          <tr>
            <th @click="sortBy('company')">公司 {{ sortIcon('company') }}</th>
            <th @click="sortBy('position')">职位 {{ sortIcon('position') }}</th>
            <th @click="sortBy('channel')">渠道 {{ sortIcon('channel') }}</th>
            <th @click="sortBy('applied_date')">投递时间 {{ sortIcon('applied_date') }}</th>
            <th>状态</th>
            <th style="width:80px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="app in sortedApps" :key="app.id" style="cursor:pointer" @click="$router.push('/detail/' + app.id)">
            <td class="company-cell">{{ app.company }}</td>
            <td class="position-cell">{{ app.position }}</td>
            <td><span class="text-sm text-muted">{{ app.channel }}</span></td>
            <td><span class="text-sm text-muted">{{ app.applied_date }}</span></td>
            <td><StatusBadge :status="app.status" /></td>
            <td>
              <button class="btn btn-sm btn-ghost" @click.stop="$router.push('/edit/' + app.id)">编辑</button>
            </td>
          </tr>
          <tr v-if="applications.length === 0">
            <td colspan="6" class="text-center" style="padding:40px;color:#9ca3af">
              暂无投递记录，点击右上角「新增投递」开始
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import StatusBadge from '../components/StatusBadge.vue'

const api = window.electronAPI
const applications = ref([])
const filters = ref({ search: '', status: 'all', channel: '' })
const sortField = ref('applied_date')
const sortDir = ref(-1)

const statuses = [
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待投递' },
  { value: 'applied', label: '已投递' },
  { value: 'screening', label: '简历筛选' },
  { value: 'interview', label: '面试中' },
  { value: 'offer', label: '已拿Offer' },
  { value: 'rejected', label: '已拒绝' },
  { value: 'closed', label: '已关闭' }
]

const channels = ['BOSS直聘', '智联招聘', '前程无忧', '猎聘', '内推', '官网', '其他']

const sortedApps = computed(() => {
  const arr = [...applications.value]
  arr.sort((a, b) => {
    const va = a[sortField.value] || ''
    const vb = b[sortField.value] || ''
    return va < vb ? -sortDir.value : va > vb ? sortDir.value : 0
  })
  return arr
})

function sortBy(field) {
  if (sortField.value === field) sortDir.value *= -1
  else { sortField.value = field; sortDir.value = 1 }
}

function sortIcon(field) {
  if (sortField.value !== field) return ''
  return sortDir.value === 1 ? '↑' : '↓'
}

let searchTimer = null
function doSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadData, 300)
}

async function loadData() {
  applications.value = await api.getApplications({
    status: filters.value.status !== 'all' ? filters.value.status : undefined,
    search: filters.value.search || undefined,
    channel: filters.value.channel || undefined
  })
}

onMounted(loadData)
</script>
