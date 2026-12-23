<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { FileTemplatePage, useFileTemplatePage } from '@/views/(shared)/system/file-template'

// 租户单据模板页，维护本租户的模板，可把平台模板整组另存一份覆盖
defineOptions({ name: 'SystemFileTemplate' })

/** 本租户模板的列表、编辑和删除流程 */
const ctx = useFileTemplatePage({ tableKey: TABLE_KEY.WORKSPACE_FILE_TEMPLATE, tenantTemplate: true })
</script>

<template>
  <FileTemplatePage :ctx="ctx" :record-table-key="TABLE_KEY.WORKSPACE_FILE_TEMPLATE_RECORDS" />
</template>
