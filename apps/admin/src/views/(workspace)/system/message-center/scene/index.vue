<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { MessageScenePage, useMessageScenePage } from '@/views/(shared)/system/message-center'

// 租户消息场景页，覆盖本租户的场景配置，模板可以沿用平台设置
defineOptions({ name: 'SystemMessageCenterScene' })

/** 场景列表、编辑、恢复默认和预览流程 */
const ctx = useMessageScenePage({ tableKey: TABLE_KEY.WORKSPACE_MESSAGE_SCENE, canInheritTemplates: true })
</script>

<template>
  <MessageScenePage :ctx="ctx" />
</template>
