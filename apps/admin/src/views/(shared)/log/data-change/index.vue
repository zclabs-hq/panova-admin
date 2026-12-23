<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import LogDataChangeSheet from './components/LogDataChangeSheet.vue'
import LogDataChangeTable from './components/LogDataChangeTable.vue'
import { useLogDataChangePage } from './composables/useLogDataChangePage'

// 组合数据变更日志列表、筛选和详情弹层
defineOptions({ name: 'LogDataChange' })

/** 数据变更日志页面的查询状态与交互入口 */
const ctx = useLogDataChangePage()
</script>

<template>
  <PageMain>
    <LogDataChangeTable :ctx="ctx" />
    <LogDataChangeSheet :ctx="ctx" />
  </PageMain>
</template>
