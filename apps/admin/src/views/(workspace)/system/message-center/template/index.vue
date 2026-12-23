<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MessageTemplatePage, useMessageTemplatePage } from '@/views/(shared)/system/message-center'

// 租户消息模板页，维护本租户的模板并只读查看平台模板
defineOptions({ name: 'SystemMessageCenterTemplate' })

/** 模板列表、编辑、预览、测试发送和删除流程 */
const ctx = useMessageTemplatePage({ tableKey: TABLE_KEY.WORKSPACE_MESSAGE_TEMPLATE })
</script>

<template>
  <MessageTemplatePage :ctx="ctx" />
</template>
