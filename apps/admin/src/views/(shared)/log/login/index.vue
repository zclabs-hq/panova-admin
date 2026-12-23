<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import LogLoginSheet from './components/LogLoginSheet.vue'
import LogLoginTable from './components/LogLoginTable.vue'
import { useLogLoginPage } from './composables/useLogLoginPage'

// 组合登录日志列表、筛选和详情弹层
defineOptions({ name: 'LogLogin' })

/** 登录日志页面的查询状态与交互入口 */
const ctx = useLogLoginPage()
</script>

<template>
  <PageMain>
    <LogLoginTable :ctx="ctx" />
    <LogLoginSheet :ctx="ctx" />
  </PageMain>
</template>
