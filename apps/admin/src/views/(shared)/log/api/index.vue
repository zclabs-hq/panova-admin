<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import LogApiSheet from './components/LogApiSheet.vue'
import LogApiTable from './components/LogApiTable.vue'
import { useLogApiPage } from './composables/useLogApiPage'

// 组合接口日志列表、筛选和详情弹层
defineOptions({ name: 'LogApi' })

/** 接口日志页面的查询状态与交互入口 */
const ctx = useLogApiPage()
</script>

<template>
  <PageMain>
    <LogApiTable :ctx="ctx" />
    <LogApiSheet :ctx="ctx" />
  </PageMain>
</template>
