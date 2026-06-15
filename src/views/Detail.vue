<template>
  <div v-if="app">
    <!-- Header -->
    <div class="detail-header">
      <div>
        <h2>{{ app.company }}</h2>
        <div class="subtitle">{{ app.position }}</div>
      </div>
      <div class="flex gap-8">
        <button class="btn btn-secondary" @click="$router.push('/edit/' + app.id)">编辑</button>
        <button class="btn btn-danger" @click="doDelete">删除</button>
      </div>
    </div>

    <!-- Detail Grid -->
    <div class="card">
      <div class="detail-grid">
        <div class="detail-field">
          <div class="field-label">状态</div>
          <div class="field-value"><StatusBadge :status="app.status" /></div>
        </div>
        <div class="detail-field">
          <div class="field-label">投递时间</div>
          <div class="field-value">{{ app.applied_date }}</div>
        </div>
        <div class="detail-field">
          <div class="field-label">投递渠道</div>
          <div class="field-value">{{ app.channel || '-' }}</div>
        </div>
        <div class="detail-field">
          <div class="field-label">薪资范围</div>
          <div class="field-value">{{ salaryText }}</div>
        </div>
        <div class="detail-field">
          <div class="field-label">简历版本</div>
          <div class="field-value">
            <template v-if="app.resume">
              <span style="color:#4f46e5;cursor:pointer" @click="openResumePdf(app.resume)">{{ app.resume.name }} ({{ app.resume.version }})</span>
            </template>
            <template v-else>{{ app.resume_version || '-' }}</template>
          </div>
        </div>
        <div class="detail-field">
          <div class="field-label">JD链接</div>
          <div class="field-value">
            <a v-if="app.jd_url" :href="app.jd_url" target="_blank" style="color:#4f46e5">查看</a>
            <span v-else>-</span>
          </div>
        </div>
        <div class="detail-field" style="grid-column:1/-1">
          <div class="field-label">备注</div>
          <div class="field-value" style="white-space:pre-wrap">{{ app.notes || '-' }}</div>
        </div>
      </div>
    </div>

    <!-- HR Info -->
    <div class="card mt-16" v-if="app.hr_name || app.hr_phone || app.hr_email">
      <div class="card-header">HR 联系方式</div>
      <div class="detail-grid" style="margin:0">
        <div class="detail-field" v-if="app.hr_name">
          <div class="field-label">姓名</div>
          <div class="field-value">{{ app.hr_name }}</div>
        </div>
        <div class="detail-field" v-if="app.hr_phone">
          <div class="field-label">电话</div>
          <div class="field-value">{{ app.hr_phone }}</div>
        </div>
        <div class="detail-field" v-if="app.hr_email">
          <div class="field-label">邮箱</div>
          <div class="field-value">{{ app.hr_email }}</div>
        </div>
      </div>
    </div>

    <!-- Interviews -->
    <div class="card mt-16">
      <div class="flex justify-between items-center" style="margin-bottom:12px">
        <div class="card-header" style="margin:0">面试记录</div>
        <button class="btn btn-sm btn-primary" @click="showInterviewModal = true">+ 添加</button>
      </div>
      <div v-if="app.interviews.length === 0" class="text-sm text-muted" style="padding:12px 0">暂无面试记录</div>
      <div v-else class="timeline">
        <div v-for="iv in app.interviews" :key="iv.id" class="timeline-item">
          <div class="flex justify-between">
            <div>
              <span class="t-round">第{{ iv.round }}轮</span>
              <span class="t-date" style="margin-left:8px">{{ iv.interview_date }} {{ iv.interview_mode }}</span>
            </div>
            <button class="btn btn-sm btn-ghost" @click="deleteInterview(iv.id)">删除</button>
          </div>
          <div v-if="iv.interviewer" class="t-detail">面试官：{{ iv.interviewer }}</div>
          <div v-if="iv.content" class="t-detail">内容：{{ iv.content }}</div>
          <div v-if="iv.feedback" class="t-detail">反馈：{{ iv.feedback }}</div>
          <div v-if="iv.rating" class="t-detail">评分：{{ '★'.repeat(iv.rating) }}{{ '☆'.repeat(5 - iv.rating) }}</div>
        </div>
      </div>
    </div>

    <!-- Tasks -->
    <div class="card mt-16">
      <div class="flex justify-between items-center" style="margin-bottom:12px">
        <div class="card-header" style="margin:0">待办事项</div>
        <button class="btn btn-sm btn-primary" @click="showTaskModal = true">+ 添加</button>
      </div>
      <div v-if="app.tasks.length === 0" class="text-sm text-muted" style="padding:12px 0">暂无待办</div>
      <div v-else>
        <div v-for="t in app.tasks" :key="t.id" class="task-item">
          <input type="checkbox" class="task-checkbox" :checked="t.completed" @change="store.toggleTask(t.id, !t.completed)" />
          <div class="task-title" :class="{ done: t.completed }">{{ t.title }}</div>
          <div class="task-due" :class="{ urgent: isUrgent(t.due_date) }">{{ t.due_date }}</div>
          <button class="btn btn-sm btn-ghost" @click="store.removeTask(t.id)">删除</button>
        </div>
      </div>
    </div>

    <!-- Add Interview Modal -->
    <div v-if="showInterviewModal" class="modal-overlay" @click.self="showInterviewModal = false">
      <div class="modal-content">
        <div class="modal-header">
          <h3>添加面试记录</h3>
          <button class="btn btn-sm btn-ghost" @click="showInterviewModal = false">✕</button>
        </div>
        <div class="form-group">
          <label>面试轮次</label>
          <input class="form-control" type="number" min="1" v-model="interviewForm.round" />
        </div>
        <div class="form-group">
          <label>面试日期</label>
          <input class="form-control" type="date" v-model="interviewForm.interview_date" />
        </div>
        <div class="form-group">
          <label>面试方式</label>
          <select class="form-control" v-model="interviewForm.interview_mode">
            <option value="">请选择</option>
            <option>电话</option><option>视频</option><option>现场</option><option>笔试</option>
          </select>
        </div>
        <div class="form-group">
          <label>面试官</label>
          <input class="form-control" v-model="interviewForm.interviewer" placeholder="姓名" />
        </div>
        <div class="form-group">
          <label>面试内容</label>
          <textarea class="form-control" v-model="interviewForm.content" placeholder="问了哪些问题"></textarea>
        </div>
        <div class="form-group">
          <label>反馈/结果</label>
          <textarea class="form-control" v-model="interviewForm.feedback" placeholder="面试反馈"></textarea>
        </div>
        <div class="form-group">
          <label>自我评分</label>
          <select class="form-control" v-model.number="interviewForm.rating">
            <option :value="0">未评价</option>
            <option :value="1">1★</option><option :value="2">2★</option><option :value="3">3★</option><option :value="4">4★</option><option :value="5">5★</option>
          </select>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="showInterviewModal = false">取消</button>
          <button class="btn btn-primary" @click="submitInterview">保存</button>
        </div>
      </div>
    </div>

    <!-- Add Task Modal -->
    <div v-if="showTaskModal" class="modal-overlay" @click.self="showTaskModal = false">
      <div class="modal-content">
        <div class="modal-header">
          <h3>添加待办</h3>
          <button class="btn btn-sm btn-ghost" @click="showTaskModal = false">✕</button>
        </div>
        <div class="form-group">
          <label>待办内容</label>
          <input class="form-control" v-model="taskForm.title" placeholder="如：跟进面试结果" />
        </div>
        <div class="form-group">
          <label>截止日期</label>
          <input class="form-control" type="date" v-model="taskForm.due_date" />
        </div>
        <div class="form-group">
          <label>类型</label>
          <select class="form-control" v-model="taskForm.type">
            <option value="follow_up">跟进</option>
            <option value="interview_prep">面试准备</option>
            <option value="other">其他</option>
          </select>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="showTaskModal = false">取消</button>
          <button class="btn btn-primary" @click="submitTask">保存</button>
        </div>
      </div>
    </div>

  </div>
  <div v-else class="empty-state" style="padding:80px">
    <p>加载中...</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/appStore'
import StatusBadge from '../components/StatusBadge.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const app = computed(() => store.currentApp)

const showInterviewModal = ref(false)
const showTaskModal = ref(false)

const interviewForm = ref({ round: 1, interview_date: '', interview_mode: '', interviewer: '', content: '', feedback: '', rating: 0 })
const taskForm = ref({ title: '', due_date: '', type: 'follow_up' })

const salaryText = computed(() => {
  if (!app.value) return '-'
  const { salary_min, salary_max } = app.value
  if (!salary_min && !salary_max) return '-'
  if (salary_min && salary_max) return `${salary_min}k - ${salary_max}k`
  return salary_min ? `${salary_min}k+` : `≤${salary_max}k`
})

function isUrgent(date) {
  if (!date) return false
  return (new Date(date) - new Date()) / 86400000 < 3
}

async function openResumePdf(resume) {
  if (resume.file_path) {
    const ok = await window.electronAPI.openPdf(resume.file_path)
    if (!ok) alert('无法打开PDF文件')
  } else {
    alert('该简历没有关联的PDF文件')
  }
}

async function doDelete() {
  if (confirm('确认删除这条投递记录？')) {
    await store.deleteApplication(app.value.id)
    router.push('/')
  }
}

function resetInterviewForm() {
  interviewForm.value = { round: (app.value?.interviews?.length || 0) + 1, interview_date: '', interview_mode: '', interviewer: '', content: '', feedback: '', rating: 0 }
}

async function submitInterview() {
  await store.addInterview({ ...interviewForm.value, application_id: app.value.id })
  showInterviewModal.value = false
  resetInterviewForm()
}

async function submitTask() {
  await store.addTask({ ...taskForm.value, application_id: app.value.id })
  showTaskModal.value = false
  taskForm.value = { title: '', due_date: '', type: 'follow_up' }
}

async function deleteInterview(id) {
  if (confirm('删除此面试记录？')) {
    await store.removeInterview(id)
  }
}

watch(() => showInterviewModal.value, (v) => { if (v) resetInterviewForm() })

watch(() => route.params.id, (id) => {
  if (id) store.loadApplication(parseInt(id))
})

onMounted(() => { store.loadApplication(parseInt(route.params.id)) })
</script>
