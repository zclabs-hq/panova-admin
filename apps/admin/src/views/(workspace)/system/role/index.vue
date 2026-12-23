<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { ROLE_CODE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'
import { RoleAssignTabs, RolePage, useRolePage } from '@/views/(shared)/system/role'

import RoleUserAssignTable from './components/RoleUserAssignTable.vue'

// 角色管理页
defineOptions({ name: 'SystemRole' })

const { t } = useI18n()

/** 角色列表与用户授权流程的页面状态 */
const ctx = useRolePage({
  tableKey: TABLE_KEY.WORKSPACE_ROLE,
  dataRuleTableKey: TABLE_KEY.WORKSPACE_ROLE_DATA_RULES,
  builtinRoleCode: ROLE_CODE.TENANT_ADMIN,
})
</script>

<template>
  <RolePage :ctx="ctx">
    <template #assign>
      <RoleAssignTabs
        v-model="ctx.activeAssignTab.value"
        :role="ctx.roleSelectList.selectedRole.value"
        :menu-assign="ctx.menuAssign"
        :data-rules="ctx.dataRules"
        :field-rules="ctx.fieldRules"
        :user-label="t('page.system.role.assignUser')"
        :user-title="t('page.system.role.assignUserTitle', { name: ctx.roleSelectList.selectedRole.value?.name ?? '' })"
        :user-description="t('page.system.role.assignUserHint')"
        show-data-scope
      >
        <template #user="{ role }">
          <RoleUserAssignTable :role="role" />
        </template>
      </RoleAssignTabs>
    </template>
  </RolePage>
</template>
