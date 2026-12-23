<script setup lang="ts">
import type { SysRoleResult } from '@panova/framework/service/api'
import type { UseRoleUsersPageReturn } from '../composables/useRoleUsersPage'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { EmptyState } from '@panova/framework/components/feedback'
import { useI18n } from 'vue-i18n'

// 平台角色已授权用户只读面板，未选择角色时显示空状态
defineOptions({ name: 'RoleUsersPanel' })

const props = withDefaults(defineProps<Props>(), { role: null })

interface Props {
  /** 当前选中的平台角色，未选择时不查询成员 */
  role?: Nullable<SysRoleResult>
  /** 已授权用户分页，由平台角色页创建 */
  ctx: UseRoleUsersPageReturn
}

const { t } = useI18n()

/** 页面传入的已授权用户分页 */
const ctx = props.ctx

/** 用户名称搜索框的受控值 */
const keyword = ctx.table.bindSearchField('keyword')
</script>

<template>
  <!-- 工具栏保留外扩焦点环，表格内容区负责滚动和裁剪 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <!-- 未选择角色时的空状态 -->
    <EmptyState
      v-if="!props.role"
      class="min-h-0 flex-1"
      :text="t('page.system.role.authorizationEmpty')"
    />

    <!-- 选中角色后，展示该角色下的用户列表 -->
    <DataTableRoot
      v-else
      surface="card"
      class="min-h-0 flex-1"
    >
      <template #toolbar>
        <DataTableToolbar
          v-model:search="keyword"
          :table="ctx.table.table"
          :loading="ctx.table.loading.value"
          :search-placeholder="t('page.system.role.authorizedUserSearchPlaceholder')"
          @search="ctx.table.search"
        />
      </template>

      <DataTableTable
        :table="ctx.table.table"
        :loading="ctx.table.loading.value"
        @refresh="ctx.table.refresh"
      />

      <!-- 底部分页 -->
      <template #pagination>
        <DataTablePagination :table="ctx.table.table" :loading="ctx.table.loading.value" />
      </template>
    </DataTableRoot>
  </section>
</template>
