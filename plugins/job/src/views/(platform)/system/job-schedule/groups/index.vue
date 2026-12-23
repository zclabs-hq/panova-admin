<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import GroupOperateSheet from './components/GroupOperateSheet.vue'
import GroupTable from './components/GroupTable.vue'
import { useGroupPage } from './composables/useGroupPage'

// 平台执行器管理页组合表格与操作抽屉
defineOptions({ name: 'PlatformSystemJobGroups' })

const { t } = useI18n()

/** 执行器列表、编辑与删除流程 */
const ctx = useGroupPage()
</script>

<template>
  <PageMain class="gap-base">
    <GroupTable :ctx="ctx" />
    <GroupOperateSheet
      :open="ctx.open.value"
      :saving="ctx.saving.value"
      :editing="ctx.editing.value"
      :value="ctx.form.value"
      @update:open="v => { if (!v) ctx.handleCloseSheet() }"
      @submit="ctx.handleSubmit"
    />
    <ConfirmDialog :ctx="ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
