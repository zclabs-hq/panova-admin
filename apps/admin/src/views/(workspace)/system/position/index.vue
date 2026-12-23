<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import PositionOperateSheet from './components/PositionOperateSheet.vue'
import PositionRoleAssignSheet from './components/PositionRoleAssignSheet.vue'
import PositionTable from './components/PositionTable.vue'
import { usePositionPage } from './composables/usePositionPage'

// 岗位管理页
defineOptions({ name: 'SystemPosition' })

const { t } = useI18n()

/** 岗位列表和角色分配的页面状态 */
const ctx = usePositionPage()
</script>

<template>
  <PageMain>
    <PositionTable :ctx="ctx" />

    <PositionOperateSheet :form="ctx.page.form" />
    <PositionRoleAssignSheet :role-assign="ctx.roleAssign" />

    <ConfirmDialog
      :ctx="ctx.page.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />
    <ConfirmDialog :ctx="ctx.page.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
