import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToastStore = defineStore('toast', () => {
  const toasts = ref([])
  let nextId = 1

  function add(message, type = 'info', duration = 3000) {
    const id = nextId++
    toasts.value.push({ id, message, type })
    if (duration > 0) {
      setTimeout(() => remove(id), duration)
    }
    return id
  }

  function remove(id) {
    const idx = toasts.value.findIndex(t => t.id === id)
    if (idx !== -1) toasts.value.splice(idx, 1)
  }

  function success(msg) { return add(msg, 'success') }
  function error(msg) { return add(msg, 'error', 5000) }
  function info(msg) { return add(msg, 'info') }
  function warning(msg) { return add(msg, 'warning', 4000) }

  return { toasts, add, remove, success, error, info, warning }
})
