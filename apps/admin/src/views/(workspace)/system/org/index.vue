<script setup lang="ts">
import { ConfirmDialog } from '@panova/framework/components/form'
import { MasterDetailLayout, PageMain } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'
import CascadeStatusDialog from './components/CascadeStatusDialog.vue'
import DeptOperateSheet from './components/DeptOperateSheet.vue'
import DeptPositionAssignSheet from './components/DeptPositionAssignSheet.vue'
import DeptTable from './components/DeptTable.vue'
import OrgOperateSheet from './components/OrgOperateSheet.vue'
import OrgTreePanel from './components/OrgTreePanel.vue'
import { useOrgPage } from './composables/useOrgPage'

// 组织管理页：左侧选择组织，右侧管理该组织下的部门
defineOptions({ name: 'SystemOrg' })

const { t } = useI18n()

/** 组织树与部门表格的页面状态 */
const ctx = useOrgPage()
</script>

<template>
  <PageMain>
    <MasterDetailLayout
      :master-default-size="20"
      :master-min-size="16"
      :master-max-size="32"
    >
      <template #master="{ showRecord }">
        <OrgTreePanel :ctx="ctx" @select="showRecord" />
      </template>

      <template #detail>
        <DeptTable :ctx="ctx.deptPage" />
      </template>
    </MasterDetailLayout>

    <OrgOperateSheet :ctx="ctx.orgOperate" />
    <DeptOperateSheet :ctx="ctx.deptPage" />
    <DeptPositionAssignSheet :ctx="ctx.deptPage" />

    <ConfirmDialog :ctx="ctx.orgOperate.remove.dialog" :title="t('common.delete')" />
    <ConfirmDialog :ctx="ctx.deptPage.remove.dialog" :title="t('common.delete')" />
    <CascadeStatusDialog :ctx="ctx.orgOperate.cascadeStatus.confirm" />
    <CascadeStatusDialog :ctx="ctx.deptPage.cascadeStatus.confirm" />
  </PageMain>
</template>
