<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MessageRecordPage, useMessageRecordPage } from '@/views/(shared)/system/message-center'

// 平台发送记录页，查看平台发出的消息并手动发送
defineOptions({ name: 'PlatformSystemMessageCenterRecord' })

/** 发送记录、投递明细、取消预约和手动发送流程 */
const ctx = useMessageRecordPage({ tableKey: TABLE_KEY.PLATFORM_MESSAGE_RECORD })
</script>

<template>
  <MessageRecordPage :ctx="ctx" />
</template>
