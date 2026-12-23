<script setup lang="ts">
import { ConfirmDialog, PasswordResultDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import PlatformUserOperateSheet from './components/PlatformUserOperateSheet.vue'
import PlatformUserTable from './components/PlatformUserTable.vue'
import UserLoginLockSheet from './components/UserLoginLockSheet.vue'
import UserRoleAssignSheet from './components/UserRoleAssignSheet.vue'
import UserTenantsSheet from './components/UserTenantsSheet.vue'
import { useUserPage } from './composables/useUserPage'

// 平台用户管理页：管理全部账号，可按用户范围只看平台用户或非平台用户
defineOptions({ name: 'PlatformSystemUser' })

const { t } = useI18n()

/** 组装平台后台用户页需要的表格和操作状态 */
const ctx = useUserPage()
</script>

<template>
  <PageMain>
    <PlatformUserTable :ctx="ctx" />

    <PlatformUserOperateSheet :ctx="ctx" />
    <UserRoleAssignSheet :role-assign="ctx.roleAssign" />

    <!-- 查看用户所属租户（只读） -->
    <UserTenantsSheet :user-tenants="ctx.userTenants" />

    <!-- 查看登录失败次数与锁定状态，并解除锁定 -->
    <UserLoginLockSheet :login-lock="ctx.loginLock" />

    <!-- 改状态、重置密码、删除前都弹确认 -->
    <ConfirmDialog
      :ctx="ctx.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />

    <ConfirmDialog
      :ctx="ctx.resetPassword.dialog"
      :title="t('page.system.user.resetPassword')"
      :destructive="false"
    />

    <ConfirmDialog :ctx="ctx.identities.remove.dialog" :title="t('page.system.user.identity.remove')" />

    <ConfirmDialog :ctx="ctx.remove.dialog" :title="t('common.delete')" />

    <PasswordResultDialog :ctx="ctx.resetPassword.result" />
  </PageMain>
</template>
