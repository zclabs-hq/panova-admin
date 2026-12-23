<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import JobLogClearSheet from './components/JobLogClearSheet.vue'
import JobLogSheet from './components/JobLogSheet.vue'
import JobLogTable from './components/JobLogTable.vue'
import { useJobLogPage } from './composables/useJobLogPage'

// 平台执行记录页面
defineOptions({ name: 'PlatformSystemJobLogs' })

const { t } = useI18n()

/** 执行记录列表和弹层的共享状态 */
const ctx = useJobLogPage()
</script>

<template>
  <PageMain>
    <JobLogTable :ctx="ctx" />
    <JobLogSheet :ctx="ctx" />
    <JobLogClearSheet
      :open="ctx.clearOpen.value"
      :saving="ctx.clearing.value"
      :groups="ctx.groups.value"
      :default-group="ctx.table.searchParams.value.jobGroup"
      @update:open="value => { if (!value) ctx.handleCloseClearSheet() }"
      @submit="ctx.handleClear"
    />
    <ConfirmDialog :ctx="ctx.kill.dialog" :title="t('page.job.kill')" />
  </PageMain>
</template>
