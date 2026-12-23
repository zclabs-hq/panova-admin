<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import LoginSessionTable from './components/LoginSessionTable.vue'
import { useLoginSessionPage } from './composables/useLoginSessionPage'

// 平台后台登录会话管理页
defineOptions({ name: 'PlatformSystemLoginSession' })

const { t } = useI18n()

/** 会话查询、筛选和撤销流程 */
const ctx = useLoginSessionPage()
</script>

<template>
  <PageMain>
    <LoginSessionTable :ctx="ctx" />

    <!-- 撤销会话前弹确认 -->
    <ConfirmDialog
      :ctx="ctx.revoke.dialog"
      :title="t('page.system.loginSession.revokeTitle')"
      :ok-text="t('page.system.loginSession.revoke')"
    />
  </PageMain>
</template>
