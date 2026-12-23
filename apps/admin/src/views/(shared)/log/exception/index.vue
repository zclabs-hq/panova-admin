<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import LogExceptionSheet from './components/LogExceptionSheet.vue'
import LogExceptionTable from './components/LogExceptionTable.vue'
import { useLogExceptionPage } from './composables/useLogExceptionPage'

// 组合异常日志列表、筛选和详情弹层
defineOptions({ name: 'LogException' })

/** 异常日志页面的查询状态与交互入口 */
const ctx = useLogExceptionPage()
</script>

<template>
  <PageMain>
    <LogExceptionTable :ctx="ctx" />
    <LogExceptionSheet :ctx="ctx" />
  </PageMain>
</template>
