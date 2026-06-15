import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useToastStore } from './toastStore'

const api = window.electronAPI

export const useAppStore = defineStore('app', () => {
  const stats = ref(null)
  const applications = ref([])
  const currentApp = ref(null)
  const loading = ref(false)

  async function loadStats() {
    stats.value = await api.getStats()
    return stats.value
  }

  async function loadApplications(filters = {}) {
    loading.value = true
    applications.value = await api.getApplications(filters)
    loading.value = false
    return applications.value
  }

  async function loadApplication(id) {
    loading.value = true
    currentApp.value = await api.getApplication(id)
    loading.value = false
    return currentApp.value
  }

  async function createApplication(data) {
    const toast = useToastStore()
    const id = await api.createApplication(data)
    await loadApplications()
    toast.success('投递记录已创建')
    return id
  }

  async function updateApplication(id, data) {
    const toast = useToastStore()
    await api.updateApplication(id, data)
    await loadApplication(id)
    await loadApplications()
    toast.success('投递记录已更新')
  }

  async function updateStatus(id, status) {
    const toast = useToastStore()
    await api.updateStatus(id, status)
    if (currentApp.value && currentApp.value.id === id) {
      currentApp.value.status = status
    }
    await loadApplications()
    toast.info('状态已更新')
  }

  async function deleteApplication(id) {
    const toast = useToastStore()
    await api.deleteApplication(id)
    currentApp.value = null
    await loadApplications()
    toast.success('投递记录已删除')
  }

  // Interviews
  async function addInterview(data) {
    const toast = useToastStore()
    await api.createInterview(data)
    if (currentApp.value && currentApp.value.id === data.application_id) {
      await loadApplication(data.application_id)
    }
    toast.success('面试记录已添加')
  }

  async function removeInterview(id) {
    const toast = useToastStore()
    await api.deleteInterview(id)
    if (currentApp.value) {
      await loadApplication(currentApp.value.id)
    }
    toast.info('面试记录已删除')
  }

  // Tasks
  async function addTask(data) {
    const toast = useToastStore()
    await api.createTask(data)
    if (currentApp.value && currentApp.value.id === data.application_id) {
      await loadApplication(data.application_id)
    }
    toast.success('待办已添加')
  }

  async function toggleTask(id, completed) {
    await api.toggleTask(id, completed)
    if (currentApp.value) {
      await loadApplication(currentApp.value.id)
    }
  }

  async function removeTask(id) {
    const toast = useToastStore()
    await api.deleteTask(id)
    if (currentApp.value) {
      await loadApplication(currentApp.value.id)
    }
    toast.info('待办已删除')
  }

  return {
    stats, applications, currentApp, loading,
    loadStats, loadApplications, loadApplication,
    createApplication, updateApplication, updateStatus, deleteApplication,
    addInterview, removeInterview,
    addTask, toggleTask, removeTask
  }
})
