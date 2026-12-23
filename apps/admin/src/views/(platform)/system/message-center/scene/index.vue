<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MessageScenePage, useMessageScenePage } from '@/views/(shared)/system/message-center'

// 平台消息场景页，配置各租户默认的场景渠道、模板和接收人
defineOptions({ name: 'PlatformSystemMessageCenterScene' })

/** 场景列表、编辑、恢复默认和预览流程；平台本身就是模板来源，没有可沿用的上级模板 */
const ctx = useMessageScenePage({ tableKey: TABLE_KEY.PLATFORM_MESSAGE_SCENE, canInheritTemplates: false })
</script>

<template>
  <MessageScenePage :ctx="ctx" />
</template>
