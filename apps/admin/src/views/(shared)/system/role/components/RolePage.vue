<script setup lang="ts">
import type { UseRolePageReturn } from '../composables/useRolePage'
import { ConfirmDialog, FormSheet } from '@panova/framework/components/form'
import { PageMain } from '@panova/framework/components/page'
import { joinDisplayParts } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RoleOperateSheet from './RoleOperateSheet.vue'
import RoleTable from './RoleTable.vue'

/** 平台和工作区角色页共用的列表与编辑上下文 */
interface Props {
  /** 角色列表、编辑和删除流程 */
  ctx: UseRolePageReturn
}

/** 具体授权内容由入口页面提供 */
interface Slots {
  /** 角色菜单、用户和资源规则授权区 */
  assign: () => unknown
}

// 共用角色列表与编辑流程，授权区由入口提供
defineOptions({ name: 'RolePage' })

const props = defineProps<Props>()

/** 入口提供的角色授权区域 */
defineSlots<Slots>()

const { t } = useI18n()

/** 授权抽屉中的角色 */
const grantRole = computed(() => props.ctx.roleSelectList.selectedRole.value)

/** 抽屉标题下方显示角色名称和编码，方便确认正在授权的对象 */
const grantDescription = computed(() =>
  grantRole.value
    ? joinDisplayParts([grantRole.value.name, grantRole.value.code])
    : '',
)
</script>

<template>
  <PageMain>
    <RoleTable :ctx="ctx" />

    <!-- 各页签独立操作，授权抽屉不提供统一提交 -->
    <FormSheet
      :open="ctx.roleSelectList.grantOpen.value"
      :title="t('page.system.role.grantTitle')"
      :description="grantDescription"
      width="xl"
      content-class="col overflow-hidden p-0"
      hide-footer
      @update:open="open => !open && ctx.roleSelectList.handleCloseGrantSheet()"
    >
      <slot name="assign" />
    </FormSheet>

    <RoleOperateSheet :form="ctx.form" />

    <ConfirmDialog
      :ctx="ctx.status.dialog"
      :title="t('common.status')"
      :destructive="false"
    />
    <ConfirmDialog :ctx="ctx.remove.dialog" :title="t('common.delete')" />
  </PageMain>
</template>
