<script setup lang="ts">
import { ConfirmDialog, PasswordResultDialog } from '@panova/framework/components/form'
import { MasterDetailLayout, PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import UserInviteDialog from './components/UserInviteDialog.vue'
import UserOperateSheet from './components/UserOperateSheet.vue'
import UserOrgTreePanel from './components/UserOrgTreePanel.vue'
import UserTable from './components/UserTable.vue'
import { useUserPage } from './composables/useUserPage'

// 固定路由页组件名，便于缓存和调试
defineOptions({ name: 'SystemUser' })

const { t } = useI18n()

/** 组装租户工作区用户页的组织树、表格和操作状态 */
const ctx = useUserPage()
</script>

<template>
  <!-- 用户管理页：左边选组织过滤，右边看该组织下的用户表格 -->
  <PageMain>
    <MasterDetailLayout
      :master-default-size="20"
      :master-min-size="16"
      :master-max-size="32"
    >
      <!-- 左侧：组织树，点击节点过滤右侧用户 -->
      <template #master="{ showRecord }">
        <UserOrgTreePanel :ctx="ctx.orgTree" @select="showRecord" />
      </template>

      <template #detail>
        <UserTable :ctx="ctx" />
      </template>
    </MasterDetailLayout>

    <UserOperateSheet :ctx="ctx" />

    <ConfirmDialog
      :ctx="ctx.operate.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />

    <ConfirmDialog
      :ctx="ctx.operate.resetPassword.dialog"
      :title="t('page.system.user.resetPassword')"
      :destructive="false"
    />

    <ConfirmDialog
      :ctx="ctx.operate.identities.remove.dialog"
      :title="t('page.system.user.identity.remove')"
    />

    <ConfirmDialog
      :ctx="ctx.operate.invite.dialog"
      :title="t('page.system.user.inviteTitle')"
      :destructive="false"
    />

    <UserInviteDialog :ctx="ctx.operate.inviteSheet" />

    <ConfirmDialog
      :ctx="ctx.operate.remove.dialog"
      :title="t('page.system.user.removeFromTenant')"
    />

    <PasswordResultDialog :ctx="ctx.operate.resetPassword.result" />
  </PageMain>
</template>
