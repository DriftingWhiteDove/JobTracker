<template>
  <span class="status-badge" :class="'status-' + status">
    {{ label }}
  </span>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ status: { type: String, default: 'pending' } })

const statusMap = {
  pending: '待投递', applied: '已投递', screening: '简历筛选',
  interview: '面试中', offer: '已拿Offer', rejected: '已拒绝', closed: '已关闭'
}
const label = computed(() => statusMap[props.status] || props.status)
</script>
