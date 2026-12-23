<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MessageTemplatePage, useMessageTemplatePage } from '@/views/(shared)/system/message-center'

// 平台消息模板页，维护各租户默认使用的平台模板
defineOptions({ name: 'PlatformSystemMessageCenterTemplate' })

/** 模板列表、编辑、预览、测试发送和删除流程 */
const ctx = useMessageTemplatePage({ tableKey: TABLE_KEY.PLATFORM_MESSAGE_TEMPLATE })
</script>

<template>
  <MessageTemplatePage :ctx="ctx" />
</template>
