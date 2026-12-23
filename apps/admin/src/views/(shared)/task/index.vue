<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import { TaskDetailSheet } from '@panova/framework/components/shell'
import MyTaskTable from './components/MyTaskTable.vue'
import { useMyTaskPage } from './composables/useMyTaskPage'

// 查看本人发起的后台任务及详情
defineOptions({ name: 'MyTask' })

/** 页面列表、筛选与详情抽屉状态 */
const ctx = useMyTaskPage()
</script>

<template>
  <PageMain>
    <MyTaskTable :ctx="ctx" />
    <TaskDetailSheet
      :open="ctx.sheetOpen.value"
      :task-id="ctx.selectedTaskId.value"
      @update:open="ctx.setTaskSheetOpen"
      @updated="ctx.table.refresh"
    />
  </PageMain>
</template>
