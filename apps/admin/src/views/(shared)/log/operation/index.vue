<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import LogOperationSheet from './components/LogOperationSheet.vue'
import LogOperationTable from './components/LogOperationTable.vue'
import { useLogOperationPage } from './composables/useLogOperationPage'

// 组合操作日志列表、筛选和详情弹层
defineOptions({ name: 'LogOperation' })

/** 操作日志页面的查询状态与交互入口 */
const ctx = useLogOperationPage()
</script>

<template>
  <PageMain>
    <LogOperationTable :ctx="ctx" />
    <LogOperationSheet :ctx="ctx" />
  </PageMain>
</template>
