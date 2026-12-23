<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { RecycleBinPage, useRecycleBinPage } from '@/views/(shared)/system/recycle-bin'

// 平台后台通用回收站页，管理平台级逻辑删除记录
defineOptions({ name: 'PlatformSystemRecycleBin' })

/** 平台后台回收站列表与恢复清理流程 */
const ctx = useRecycleBinPage({
  tableKey: TABLE_KEY.PLATFORM_RECYCLE_BIN,
})
</script>

<template>
  <RecycleBinPage :ctx="ctx" />
</template>
