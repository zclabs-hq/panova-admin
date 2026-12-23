<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { AnnouncementPage, useAnnouncementPage } from '@/views/(shared)/system/message-center'

// 平台公告管理页，平台公告可以投放到租户
defineOptions({ name: 'PlatformSystemMessageCenterAnnouncement' })

/** 公告列表、编辑、发布、撤回和阅读情况 */
const ctx = useAnnouncementPage({
  tableKey: TABLE_KEY.PLATFORM_ANNOUNCEMENT,
  readerTableKey: TABLE_KEY.PLATFORM_ANNOUNCEMENT_READERS,
  targetTenants: true,
})
</script>

<template>
  <AnnouncementPage :ctx="ctx" />
</template>
