<template>
  <div>
    <div class="page-header">
      <h2>简历管理</h2>
      <button class="btn btn-primary" @click="importPdf">+ 导入PDF</button>
    </div>

    <div v-if="loading" class="empty-state">
      <p>加载中...</p>
    </div>

    <div v-else-if="resumes.length === 0" class="empty-state">
      <p>暂无简历，点击右上角「导入PDF」开始</p>
    </div>

    <div v-else class="resume-grid">
      <div v-for="r in resumes" :key="r.id" class="resume-card">
        <div class="resume-card-body">
          <div class="resume-info">
            <div class="resume-name">{{ r.name }}</div>
            <div class="resume-meta">
              <span>{{ r.version }}</span>
              <span v-if="r.file_name"> · {{ r.file_name }}</span>
              <span> · {{ formatDate(r.updated_at) }}</span>
              <span> · 关联 {{ appCount(r.id) }} 个投递</span>
            </div>
          </div>
          <div class="resume-actions">
            <button class="btn btn-sm btn-secondary" @click="openPdf(r)" :disabled="!r.file_path">打开 PDF</button>
            <button class="btn btn-sm btn-secondary" @click="editResume(r)">重命名</button>
            <button class="btn btn-sm btn-danger" @click="deleteResume(r)">删除</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Rename Modal -->
    <div v-if="showForm" class="modal-overlay" @click.self="showForm = false">
      <div class="modal-content" style="min-width:400px">
        <div class="modal-header">
          <h3>重命名简历</h3>
          <button class="btn btn-sm btn-ghost" @click="showForm = false">✕</button>
        </div>
        <div class="form-group">
          <label>简历名称 *</label>
          <input class="form-control" v-model="form.name" placeholder="如：通用后端开发简历" />
        </div>
        <div class="form-group">
          <label>版本号</label>
          <input class="form-control" v-model="form.version" placeholder="如：v2.0" />
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="showForm = false">取消</button>
          <button class="btn btn-primary" :disabled="!form.name" @click="saveResume">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useToastStore } from '../stores/toastStore'

const api = window.electronAPI
const toast = useToastStore()

const resumes = ref([])
const loading = ref(true)
const showForm = ref(false)
const editId = ref(null)
const form = ref({ name: '', version: 'v1' })
const appCounts = ref({})

function formatDate(d) {
  if (!d) return ''
  return d.slice(0, 10)
}

function appCount(id) {
  return appCounts.value[id] || 0
}

async function importPdf() {
  const result = await api.selectPdf()
  if (!result) return

  // Extract name from file name (remove .pdf extension)
  const baseName = result.file_name.replace(/\.pdf$/i, '')
  const name = baseName

  try {
    await api.createResume({
      name: name,
      file_name: result.file_name,
      file_path: result.file_path,
      version: 'v1'
    })
    toast.success('简历导入成功')
    await loadData()
  } catch (e) {
    toast.error('导入失败：' + e.message)
  }
}

async function openPdf(r) {
  if (!r.file_path) {
    toast.warning('该简历没有关联的PDF文件')
    return
  }
  const ok = await api.openPdf(r.file_path)
  if (!ok) toast.error('无法打开文件')
}

function editResume(r) {
  editId.value = r.id
  form.value = { name: r.name, version: r.version || 'v1' }
  showForm.value = true
}

async function deleteResume(r) {
  if (!confirm(`确认删除简历「${r.name}」？此操作不可恢复。`)) return
  await api.deleteResume(r.id)
  toast.success('简历已删除')
  await loadData()
}

async function saveResume() {
  if (!form.value.name) return
  await api.updateResume(editId.value, {
    name: form.value.name,
    version: form.value.version
  })
  toast.success('简历已更新')
  showForm.value = false
  await loadData()
}

async function loadData() {
  resumes.value = await api.getResumes()
  const apps = await api.getApplications()
  const counts = {}
  for (const a of apps) {
    if (a.resume_id && a.resume_id > 0) {
      counts[a.resume_id] = (counts[a.resume_id] || 0) + 1
    }
  }
  appCounts.value = counts
  loading.value = false
}

onMounted(loadData)
</script>

<style scoped>
.resume-grid { display: flex; flex-direction: column; gap: 12px; }
.resume-card { background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.08); overflow: hidden; }
.resume-card-body { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; }
.resume-info { flex: 1; }
.resume-name { font-weight: 600; font-size: 15px; color: #111827; }
.resume-meta { font-size: 12px; color: #9ca3af; margin-top: 2px; }
.resume-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; margin-left: 16px; }
</style>
