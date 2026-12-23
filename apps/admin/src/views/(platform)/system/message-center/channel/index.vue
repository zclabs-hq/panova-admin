<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import MessageChannelOperateSheet from './components/MessageChannelOperateSheet.vue'
import MessageChannelTable from './components/MessageChannelTable.vue'
import { useMessageChannelPage } from './composables/useMessageChannelPage'

// 渠道配置页：维护邮件、短信等外部渠道的账号，仅平台后台可用
defineOptions({ name: 'SystemMessageCenterChannel' })

const { t } = useI18n()

/** 账号列表、编辑和确认流程 */
const ctx = useMessageChannelPage()
</script>

<template>
  <PageMain>
    <MessageChannelTable :ctx="ctx" />

    <MessageChannelOperateSheet :ctx="ctx" />

    <ConfirmDialog :ctx="ctx.page.status.dialog" :title="t('common.status')" :destructive="false" />
    <ConfirmDialog :ctx="ctx.setDefault.dialog" :title="t('page.system.messageChannel.setDefault')" :destructive="false" />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
