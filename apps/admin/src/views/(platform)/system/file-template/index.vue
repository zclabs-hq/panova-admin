<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { FileTemplatePage, useFileTemplatePage } from '@/views/(shared)/system/file-template'

// 平台单据模板页，维护各租户默认使用的平台模板
defineOptions({ name: 'PlatformSystemFileTemplate' })

/** 平台模板的列表、编辑和删除流程 */
const ctx = useFileTemplatePage({ tableKey: TABLE_KEY.PLATFORM_FILE_TEMPLATE, tenantTemplate: false })
</script>

<template>
  <FileTemplatePage :ctx="ctx" :record-table-key="TABLE_KEY.PLATFORM_FILE_TEMPLATE_RECORDS" />
</template>
