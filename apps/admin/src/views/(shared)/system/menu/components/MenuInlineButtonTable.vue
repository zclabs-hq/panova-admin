<script setup lang="ts">
import type { SysMenuResult } from '@panova/framework/service/api'
import type { UseMenuPageReturn } from '../composables/useMenuPage'
import { KeyRound, Plus, Search } from '@lucide/vue'
import { DataTableRoot, DataTableRowActionPopover, DataTableRowActions, DataTableRowContextMenu, DataTableTable, useDataTable } from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { DICT_TYPE } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createMenuRowActions } from '../table/actions'
import { createInlineMenuButtonColumns } from '../table/columns'

// 当前菜单按钮列表，可按名称或权限码筛选
defineOptions({ name: 'MenuInlineButtonTable' })

const props = withDefaults(defineProps<Props>(), {
  showDomains: false,
})

interface Props {
  /** 菜单页面共享状态与操作集合 */
  ctx: UseMenuPageReturn
  /** 按钮表格的列布局身份 */
  tableKey: string
  /** 是否展示可用范围列；可用范围是平台侧概念，租户工作区不展示 */
  showDomains?: boolean
}

/** 当前菜单按钮列表和编辑操作 */
const { subtree, operate } = props.ctx

const { t } = useI18n()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 行操作按当前用户的单项权限显示 */
const authStore = useAuthStore()

/** 按钮是否可维护由页面入口传入，共享表格不自行判断当前后台身份 */
const canManageButtons = computed(() => props.ctx.capabilities.canManageButtons)

/** 按入口权限显示操作列和业务域列 */
const columns = computed(() => createInlineMenuButtonColumns(t, {
  menuName,
  statusDict,
  showActions: canManageButtons.value,
  showDomains: props.showDomains,
}))

/** 当前菜单下按钮的本地筛选表格 */
const tableCtx = useDataTable<SysMenuResult>({
  tableKey: props.tableKey,
  data: () => subtree.filteredButtons.value,
  columns,
  rowId: row => row.id,
  rowCount: () => subtree.filteredButtons.value.length,
  showIndex: false,
  enableRowSelection: false,
})

/** 在展开的菜单行内创建按钮权限 */
function handleCreateButton() {
  operate.button.create()
}

/** 按钮资源的启停、编辑、删除操作，按单项权限隐藏 */
const rowActions = computed(() => createMenuRowActions(t, {
  hasPerm: authStore.hasPerm,
  onStatusChange: (row, next) => operate.status.handleOpenDialog(row, next),
  onEdit: row => operate.button.edit(row),
  onDelete: row => operate.remove.handleOpenDialog(row),
}))
</script>

<template>
  <section class="col gap-tight rounded-md bg-background p-tight">
    <header class="row-between flex-wrap gap-tight">
      <div class="row min-w-0 gap-tight">
        <h4 class="text-title-compact">
          {{ t('page.system.menu.buttonTab') }}
        </h4>
        <span class="text-caption-muted">
          {{ t('page.system.menu.resourceCount', { total: subtree.buttons.value.length }) }}
        </span>
      </div>
      <div class="row min-w-0 flex-1 justify-end gap-tight">
        <TextInput
          v-model="subtree.buttonKeyword.value"
          :placeholder="t('page.system.menu.buttonSearchPlaceholder')"
          class="w-full max-w-64"
        >
          <template #prefix>
            <Search class="size-4" />
          </template>
        </TextInput>
        <Button
          v-if="canManageButtons && authStore.hasPerm('sys:menu:create')"
          type="button"
          size="sm"
          class="shrink-0"
          @click.stop="handleCreateButton"
        >
          <Plus class="size-4" />
          {{ t('page.system.menu.createButton') }}
        </Button>
      </div>
    </header>

    <!-- 各种状态使用相同高度，避免展开行上下跳动 -->
    <div
      v-if="subtree.filteredButtons.value.length === 0"
      class="row-center min-h-10 gap-tight rounded-md px-tight text-center"
    >
      <KeyRound class="size-4 shrink-0 text-muted-foreground" />
      <p class="text-description-muted">
        {{ t(subtree.buttons.value.length > 0 ? 'page.system.menu.noButtonMatches' : 'page.system.menu.noButtonResources') }}
      </p>
    </div>
    <DataTableRoot
      v-else
      class="min-h-0 gap-0 bg-transparent"
      content-class="bg-transparent"
      :bordered="false"
    >
      <DataTableTable
        :table="tableCtx.table"
        :show-footer="false"
        :bordered="true"
        size="md"
      >
        <template #cell-actions="{ row }">
          <DataTableRowActions :row="row" :actions="rowActions" class="justify-center">
            <template #action-delete="action">
              <DataTableRowActionPopover :action="action" :ctx="operate.remove.rowPopover(row)" />
            </template>
          </DataTableRowActions>
        </template>

        <template #context-menu="{ row }">
          <DataTableRowContextMenu :row="row" :actions="rowActions" />
        </template>
      </DataTableTable>
    </DataTableRoot>
  </section>
</template>
