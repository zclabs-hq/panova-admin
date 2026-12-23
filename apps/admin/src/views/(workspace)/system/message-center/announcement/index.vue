<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { AnnouncementPage, useAnnouncementPage } from '@/views/(shared)/system/message-center'

// 租户公告管理页，公告只在本租户内发布
defineOptions({ name: 'SystemMessageCenterAnnouncement' })

/** 公告列表、编辑、发布、撤回和阅读情况 */
const ctx = useAnnouncementPage({
  tableKey: TABLE_KEY.WORKSPACE_ANNOUNCEMENT,
  readerTableKey: TABLE_KEY.WORKSPACE_ANNOUNCEMENT_READERS,
  targetTenants: false,
})
</script>

<template>
  <AnnouncementPage :ctx="ctx" />
</template>
