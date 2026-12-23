<script setup lang="ts">
import { TABLE_KEY } from '@panova/framework/constants'
import { ROLE_CODE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'
import {
  RoleAssignTabs,
  RolePage,
  useRolePage,
} from '@/views/(shared)/system/role'

import RoleUsersPanel from './components/RoleUsersPanel.vue'
import { useRoleUsersPage } from './composables/useRoleUsersPage'

// 平台入口使用公共角色页，用户页签保持只读
defineOptions({ name: 'PlatformSystemRole' })

const { t } = useI18n()

/** 角色列表和授权面板的页面状态 */
const ctx = useRolePage({
  tableKey: TABLE_KEY.PLATFORM_ROLE,
  dataRuleTableKey: TABLE_KEY.PLATFORM_ROLE_DATA_RULES,
  builtinRoleCode: ROLE_CODE.PLATFORM_ADMIN,
})

/** 当前平台角色已授权用户的分页，用户页签未打开时不查询 */
const roleUsers = useRoleUsersPage({
  role: ctx.roleForTab('user'),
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
        :user-label="t('page.system.role.authorizedUser')"
        :user-title="t('page.system.role.authorizedUserTitle', { name: ctx.roleSelectList.selectedRole.value?.name ?? '' })"
        :user-description="t('page.system.role.authorizedUserHint')"
        show-data-scope
      >
        <template #user="{ role }">
          <RoleUsersPanel :role="role" :ctx="roleUsers" />
        </template>
      </RoleAssignTabs>
    </template>
  </RolePage>
</template>
