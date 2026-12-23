<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import TenantConsole from './components/TenantConsole.vue'
import TenantOperateSheet from './components/TenantOperateSheet.vue'
import TenantTable from './components/TenantTable.vue'
import TenantUserImpersonateDialog from './components/TenantUserImpersonateDialog.vue'
import { useTenantPage } from './composables/useTenantPage'

// 平台租户管理页：全宽列表选租户，进入详情做模块开通、成员与代入管理
defineOptions({ name: 'PlatformTenant' })

const { t } = useI18n()

/** 租户列表、详情和操作的页面状态 */
const ctx = useTenantPage()
</script>

<template>
  <PageMain>
    <!-- 同一路由下切换：选中租户时显示详情，否则显示列表 -->
    <TenantConsole
      v-if="ctx.selectedId.value"
      v-model:active-tab="ctx.activeTab.value"
      :tenant="ctx.tenant.value"
      :aggregate="ctx.aggregate.value"
      :module="ctx.module"
      :resources="ctx.resources"
      :user-tab="ctx.userTab"
      :loading="ctx.aggregateLoading.value"
      :neighbors="ctx.neighbors.value"
      :storage-name="ctx.storageName.value"
      :can-update="ctx.permissions.update.value"
      :can-status="ctx.permissions.status.value"
      :can-delete="ctx.permissions.delete.value"
      :can-impersonate="ctx.permissions.impersonate.value"
      :can-view-module="ctx.permissions.modulePage.value"
      :can-view-users="ctx.permissions.userPage.value"
      :can-view-impersonation="ctx.permissions.impersonatePage.value"
      @edit="ctx.handleEdit"
      @toggle-status="ctx.status.handleOpenDialog"
      @archive="ctx.status.handleOpenArchiveDialog"
      @delete="ctx.remove.handleOpenDialog"
      @impersonate-owner="ctx.openImpersonateOwner"
      @back="ctx.clearSelection"
      @navigate="ctx.selectTenant"
    />
    <TenantTable v-else :ctx="ctx" />

    <!-- 弹层：新增/编辑租户，所有者代入，以及启停、归档、删除确认 -->
    <TenantOperateSheet :form="ctx.form" :owner="ctx.owner" :storage="ctx.storage" :plan="ctx.plan" />
    <TenantUserImpersonateDialog :ctx="ctx.ownerImpersonate" />
    <ConfirmDialog
      :ctx="ctx.status.dialog"
      :title="t('common.confirm')"
      :destructive="false"
    />
    <ConfirmDialog
      :ctx="ctx.status.archiveDialog"
      :title="t('page.system.tenant.archiveTitle')"
      :ok-text="t('page.system.tenant.status.archived')"
    />
    <ConfirmDialog
      :ctx="ctx.remove.dialog"
      :title="t('common.delete')"
    />
  </PageMain>
</template>
