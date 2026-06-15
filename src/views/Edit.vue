<template>
  <div>
    <div class="page-header">
      <h2>{{ isEdit ? '编辑投递' : '新增投递' }}</h2>
      <button class="btn btn-secondary" @click="$router.back()">返回</button>
    </div>

    <div class="card" style="max-width:720px">
      <form @submit.prevent="doSave">
        <div class="form-row">
          <div class="form-group">
            <label>公司名称 *</label>
            <input class="form-control" v-model="form.company" required placeholder="如：字节跳动" />
          </div>
          <div class="form-group">
            <label>职位名称 *</label>
            <input class="form-control" v-model="form.position" required placeholder="如：前端开发工程师" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>投递渠道</label>
            <select class="form-control" v-model="form.channel">
              <option value="">请选择</option>
              <option>BOSS直聘</option><option>智联招聘</option><option>前程无忧</option>
              <option>猎聘</option><option>内推</option><option>官网</option><option>其他</option>
            </select>
          </div>
          <div class="form-group">
            <label>投递状态</label>
            <select class="form-control" v-model="form.status">
              <option value="pending">待投递</option>
              <option value="applied">已投递</option>
              <option value="screening">简历筛选</option>
              <option value="interview">面试中</option>
              <option value="offer">已拿Offer</option>
              <option value="rejected">已拒绝</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>投递日期</label>
            <input class="form-control" type="date" v-model="form.applied_date" />
          </div>
          <div class="form-group">
            <label>简历版本</label>
            <select class="form-control" v-model="form.resume_id">
              <option :value="0">无（手动输入）</option>
              <option v-for="r in resumes" :key="r.id" :value="r.id">{{ r.name }} ({{ r.version }})</option>
            </select>
            <input v-if="form.resume_id === 0" class="form-control mt-16" v-model="form.resume_version" placeholder="如：v2.1-后端" style="margin-top:8px" />
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label>最低薪资 (k)</label>
            <input class="form-control" type="number" min="0" v-model.number="form.salary_min" placeholder="如：15" />
          </div>
          <div class="form-group">
            <label>最高薪资 (k)</label>
            <input class="form-control" type="number" min="0" v-model.number="form.salary_max" placeholder="如：25" />
          </div>
        </div>

        <div class="form-group">
          <label>JD链接</label>
          <input class="form-control" v-model="form.jd_url" placeholder="https://..." />
        </div>

        <div style="border-top:1px solid #e5e7eb;padding-top:16px;margin:16px 0">
          <div class="card-header" style="margin-bottom:12px">HR联系方式（选填）</div>
          <div class="form-row">
            <div class="form-group">
              <label>联系人</label>
              <input class="form-control" v-model="form.hr_name" placeholder="姓名" />
            </div>
            <div class="form-group">
              <label>电话</label>
              <input class="form-control" v-model="form.hr_phone" placeholder="手机号" />
            </div>
          </div>
          <div class="form-group">
            <label>邮箱</label>
            <input class="form-control" v-model="form.hr_email" placeholder="email@company.com" />
          </div>
        </div>

        <div class="form-group">
          <label>备注</label>
          <textarea class="form-control" v-model="form.notes" placeholder="面试感受、公司印象等" rows="4"></textarea>
        </div>

        <div class="modal-footer" style="border:none;padding:0;margin-top:8px">
          <button type="button" class="btn btn-secondary" @click="$router.back()">取消</button>
          <button type="submit" class="btn btn-primary">{{ isEdit ? '保存修改' : '创建投递' }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '../stores/appStore'
import { useToastStore } from '../stores/toastStore'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const toast = useToastStore()
const isEdit = computed(() => !!route.params.id)
const resumes = ref([])

const form = ref({
  company: '', position: '', jd_url: '', channel: '', status: 'applied',
  salary_min: 0, salary_max: 0, resume_version: '', resume_id: 0,
  hr_name: '', hr_phone: '', hr_email: '',
  applied_date: new Date().toISOString().slice(0, 10),
  notes: ''
})

onMounted(async () => {
  const api = window.electronAPI
  // Load resumes
  try { resumes.value = await api.getResumes() } catch {}

  if (isEdit.value) {
    const app = await api.getApplication(parseInt(route.params.id))
    if (app) {
      for (const key of Object.keys(form.value)) {
        form.value[key] = app[key] ?? form.value[key]
      }
    }
  } else {
    // Auto-fill resume_version from selected resume
    form.value.resume_version = ''
  }
})

// Watch resume selection to auto-fill name
import { watch } from 'vue'
watch(() => form.value.resume_id, async (id) => {
  if (id && id > 0) {
    const api = window.electronAPI
    const r = resumes.value.find(x => x.id === id)
    if (r) form.value.resume_version = r.name + ' (' + (r.version || 'v1') + ')'
  } else if (id === 0 && !isEdit.value) {
    form.value.resume_version = ''
  }
})

async function doSave() {
  if (!form.value.company || !form.value.position) return
  if (isEdit.value) {
    await store.updateApplication(parseInt(route.params.id), form.value)
  } else {
    await store.createApplication(form.value)
  }
  toast.success(isEdit.value ? '投递已更新' : '投递已创建')
  router.push('/')
}
</script>
