<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { RecycleBinPage, useRecycleBinPage } from '@/views/(shared)/system/recycle-bin'

// 租户工作区通用回收站页，管理本租户逻辑删除记录
defineOptions({ name: 'SystemRecycleBin' })

/** 租户工作区回收站列表与恢复清理流程 */
const ctx = useRecycleBinPage({
  tableKey: TABLE_KEY.WORKSPACE_RECYCLE_BIN,
})
</script>

<template>
  <RecycleBinPage :ctx="ctx" />
</template>
