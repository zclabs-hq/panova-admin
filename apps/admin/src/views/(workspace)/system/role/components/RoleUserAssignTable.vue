<script setup lang="ts">
import type { ConfirmPopoverContext } from '@panova/framework/components/form'
import type { RoleAssignedUserResult, SysRoleResult } from '@panova/framework/service/api'
import { Plus, RotateCcw, Search } from '@lucide/vue'
import {
  DataTablePagination,
  DataTableRoot,
  DataTableRowActionPopover,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
} from '@panova/framework/components/data-table'
import { EmptyState } from '@panova/framework/components/feedback'
import { ConfirmDialog } from '@panova/framework/components/form'
import { isRoleUserSourceManual } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Button } from '@panova/ui/components/ui/button'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { getUserDisplayName } from '@panova/utils/display'
import { computed, ref, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoleUserAssign } from '../composables/useRoleUserAssign'
import { createRoleAssignUserRowActions } from '../table/assign-user-actions'
import RoleUserAssignDialog from './RoleUserAssignDialog.vue'

// 展示角色已关联用户，并处理手动绑定和解绑
defineOptions({ name: 'RoleUserAssignTable' })

const props = withDefaults(defineProps<Props>(), { role: null })

interface Props {
  /** 当前角色；为空时展示授权引导 */
  role?: Nullable<SysRoleResult>
}

const { t } = useI18n()

/** 将角色 prop 作为响应式查询目标 */
const role = toRef(props, 'role')

/** 当前角色的关联用户查询与绑定流程 */
const roleUserAssign = useRoleUserAssign({ role })

/** 账号或姓名搜索框的受控值 */
const keyword = roleUserAssign.bindSearchField('keyword')

/** 添加用户弹窗开关 */
const { state: addOpen, setTrue: showAddDialog, setFalse: hideAddDialog } = useBoolean()

/** 手动解绑确认弹窗开关 */
const { state: unbindOpen, setTrue: showUnbindDialog, setFalse: hideUnbindDialog } = useBoolean()

/** 当前准备解除绑定的用户 */
const unbindTarget = ref<Nullable<RoleAssignedUserResult>>(null)

/** 将用户和角色名称放入解绑确认文案 */
const unbindMessage = computed(() => {
  if (!unbindTarget.value || !props.role) {
    return ''
  }
  return t('page.system.role.assignUserUnbindConfirm', {
    name: getUserDisplayName(unbindTarget.value),
    role: props.role.name,
  })
})

/**
 * 对手动绑定的角色用户发起解绑确认
 *
 * @param user 要解除绑定的用户
 */
function handleUnbind(user: RoleAssignedUserResult) {
  if (!isRoleUserSourceManual(user.sourceType)) {
    return
  }
  unbindTarget.value = user
  showUnbindDialog()
}

/** 打开角色用户绑定弹窗 */
function handleOpenAddDialog() {
  showAddDialog()
}

/** 确认解除当前角色与用户的绑定关系 */
async function confirmUnbind() {
  if (!unbindTarget.value) {
    return
  }
  await roleUserAssign.unbindUser(unbindTarget.value)
  hideUnbindDialog()
  unbindTarget.value = null
}

/**
 * 提交新选择的用户绑定，并关闭添加用户弹窗
 * @param userIds 新选中的用户 ID 列表
 */
async function handleAddSubmit(userIds: string[]) {
  await roleUserAssign.bindUsers(userIds)
  hideAddDialog()
}

/**
 * 生成指定行的行内解绑气泡确认上下文，确认文案与弹窗一致，请求失败时保留气泡
 *
 * @param user 待解除绑定的用户行
 * @returns 供行内气泡确认组件使用的上下文
 */
function createUnbindPopover(user: RoleAssignedUserResult): ConfirmPopoverContext {
  return {
    message: () => props.role
      ? t('page.system.role.assignUserUnbindConfirm', {
          name: getUserDisplayName(user),
          role: props.role.name,
        })
      : '',
    onConfirm: async () => {
      try {
        await roleUserAssign.unbindUser(user)
        return true
      }
      catch {
        return false
      }
    },
  }
}

/** 表格行内解绑操作 */
const rowActions = computed(() =>
  createRoleAssignUserRowActions(t, { onUnbind: handleUnbind }),
)
</script>

<template>
  <!-- 工具栏保留外扩焦点环，表格内容区负责滚动和裁剪 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <EmptyState
      v-if="!props.role"
      class="min-h-0 flex-1"
      :text="t('page.system.role.authorizationEmpty')"
    />

    <DataTableRoot
      v-else
      surface="card"
      class="min-h-0 flex-1"
    >
      <template #toolbar>
        <DataTableToolbar
          v-model:search="keyword"
          :table="roleUserAssign.table"
          :show-column-toggle="false"
          :search-placeholder="t('page.system.role.authorizedUserSearchPlaceholder')"
          @search="roleUserAssign.handleSearch"
        >
          <template #actions>
            <Button
              type="button"
              size="sm"
              class="shrink-0"
              :disabled="!props.role"
              @click="handleOpenAddDialog"
            >
              <Plus class="size-4" aria-hidden="true" />
              {{ t('page.system.role.assignUserAdd') }}
            </Button>
          </template>
          <template #tools>
            <ActionIconButton
              class="hidden md:inline-flex"
              variant="outline"
              :tight="false"
              :label="t('common.search')"
              @click="roleUserAssign.handleSearch"
            >
              <Search aria-hidden="true" />
            </ActionIconButton>
            <ActionIconButton variant="outline" :tight="false" :label="t('common.reset')" @click="roleUserAssign.handleReset">
              <RotateCcw aria-hidden="true" />
            </ActionIconButton>
          </template>
        </DataTableToolbar>
      </template>

      <DataTableTable
        :table="roleUserAssign.table"
        :loading="roleUserAssign.loading.value"
        @refresh="roleUserAssign.refresh"
      >
        <template #cell-actions="{ row }">
          <DataTableRowActions
            :row="row"
            :actions="rowActions"
            class="justify-center"
          >
            <template #action-unbind="action">
              <DataTableRowActionPopover :action="action" :ctx="createUnbindPopover(row)" destructive />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="rowActions" />
        </template>
      </DataTableTable>

      <template #pagination>
        <DataTablePagination :table="roleUserAssign.table" :loading="roleUserAssign.loading.value" />
      </template>
    </DataTableRoot>

    <!-- 弹层：批量添加用户，以及右键菜单的解绑确认（只有手动绑定的用户才能解绑） -->
    <RoleUserAssignDialog
      v-model:open="addOpen"
      :role-name="props.role?.name ?? ''"
      :assigned-user-ids="roleUserAssign.assignedUserIds.value"
      :loading="roleUserAssign.submitting.value"
      @submit="handleAddSubmit"
    />

    <ConfirmDialog
      v-model:open="unbindOpen"
      :title="t('common.delete')"
      :message="unbindMessage"
      @confirm="confirmUnbind"
    />
  </section>
</template>
