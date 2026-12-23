<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import FileStorageOperateSheet from './components/FileStorageOperateSheet.vue'
import FileStorageTable from './components/FileStorageTable.vue'
import { useFileStoragePage } from './composables/useFileStoragePage'

// 存储配置页，仅平台工作区可用
defineOptions({ name: 'SystemFileStorage' })

const { t } = useI18n()

/** 存储配置列表、编辑和确认流程 */
const ctx = useFileStoragePage()
</script>

<template>
  <PageMain>
    <FileStorageTable :ctx="ctx" />

    <FileStorageOperateSheet :ctx="ctx" />

    <ConfirmDialog :ctx="ctx.page.status.dialog" :title="t('common.status')" :destructive="false" />
    <ConfirmDialog :ctx="ctx.setDefault.dialog" :title="t('fileStorage.setDefault')" :destructive="false" />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
