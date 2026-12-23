<script setup lang="ts">
import type { SysMenuResult } from '@panova/framework/service/api'
import type { UseMenuPageReturn } from '../composables/useMenuPage'
import type { FlatMenuNode } from '../shared/menu-form'
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Plus } from '@lucide/vue'
import {
  DataTableRoot,
  DataTableRowActions,
  DataTableRowContextMenu,
  DataTableTable,
  DataTableToolbar,
  useDataTable,
} from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { DICT_TYPE, isEnabled, isMenuDirectory, isMenuPage } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { ResponsiveTabs } from '@panova/ui/components/ui-ext/responsive-tabs'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { getIcon } from '@panova/ui/lib/icons'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { useViewport } from '@panova/utils/composables/useViewport'
import { toDisplayText } from '@panova/utils/display'
import { getTreeIndentClass } from '@panova/utils/tree'
import { isNotNil } from 'es-toolkit'
import { computed, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { MENU_DOMAIN_TAB_OPTIONS } from '../composables/useMenuDomainEdit'
import { createMenuTreeRowActions } from '../table/actions'
import { createInlineMenuTreeColumns, MENU_DIMMED_CLASS } from '../table/columns'
import MenuInlineButtonTable from './MenuInlineButtonTable.vue'

// 全宽菜单树：按钮资源在所属菜单行下展开，租户与平台后台共用
defineOptions({ name: 'MenuTreeTable' })

const props = withDefaults(defineProps<Props>(), {
  showDomains: false,
})

interface Props {
  /** 菜单页面共享状态与操作集合 */
  ctx: UseMenuPageReturn
  /** 菜单树的列布局身份 */
  tableKey: string
  /** 行内按钮表格的列布局身份 */
  buttonTableKey: string
  /** 是否展示可用范围列；可用范围是平台侧概念，租户工作区不展示 */
  showDomains?: boolean
}

/** 菜单树数据、树表状态、编辑与覆写操作 */
const { roots, subtree, operate, override } = props.ctx

const { t } = useI18n()

/** 启停状态字典 */
const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 小屏使用下拉范围选择和图标操作，避免挤占搜索入口 */
const { isMobile } = useViewport()

/** 下拉和页签共用相同的范围值，切换屏幕尺寸时保留选择 */
const domainOptions = computed(() => MENU_DOMAIN_TAB_OPTIONS.map(option => ({
  value: option.value,
  label: t(option.labelKey),
})))

/**
 * 切换菜单可用范围筛选页签
 *
 * @param value 页签值
 */
function handleDomainTabChange(value: string | number) {
  const next = MENU_DOMAIN_TAB_OPTIONS.find(option => option.value === value)?.value

  if (next) {
    subtree.activeDomainTab.value = next
  }
}

/** 行操作按当前用户的单项权限显示 */
const authStore = useAuthStore()

/** 平台页可额外展示菜单可用范围列 */
const columns = computed(() => createInlineMenuTreeColumns(t, {
  menuName,
  statusDict,
  showDomains: props.showDomains,
  withOverride: isNotNil(override),
  isDimmed: subtree.isDimmed,
}))

/** 菜单平铺树的数据表格 */
const tableCtx = useDataTable<FlatMenuNode>({
  tableKey: props.tableKey,
  data: () => subtree.flatMenuNodes.value,
  columns,
  rowId: row => row.node.id,
  rowCount: () => subtree.flatMenuNodes.value.length,
  showIndex: false,
  enableRowSelection: false,
})

// 按钮资源同一时间只在一个菜单行下展开，表格展开状态跟随当前菜单
watchEffect(() => {
  const id = subtree.selectedMenuNode.value?.id

  tableCtx.expanded.value = id
    ? { [id]: true }
    : {}
})

/** 搜索输入框与菜单关键词双向同步 */
const keyword = computed({
  get: () => subtree.keyword.value,
  set: (value: string | number) => {
    subtree.keyword.value = String(value)
  },
})

/**
 * 判断菜单行能否展开按钮资源
 * @param node 当前菜单
 */
function canShowButtons(node: SysMenuResult) {
  return subtree.inlineButtonsEnabled.value && isMenuPage(node.type)
}

/**
 * 读取菜单的直属按钮数量
 * @param node 当前菜单
 */
function buttonCount(node: SysMenuResult) {
  return subtree.buttonCountByMenuId.value.get(node.id) ?? 0
}

/**
 * 统计目录下的全部菜单数量，不含目录本身和按钮
 * @param node 当前目录
 */
function menuCount(node: SysMenuResult) {
  return subtree.menuCountById.value.get(node.id) ?? 0
}

/**
 * 菜单在导航中隐藏时在名称后标注
 * @param node 当前菜单
 */
function isHiddenMenu(node: SysMenuResult) {
  return isNotNil(node.visible) && !isEnabled(node.visible)
}

/**
 * 点击行时目录切换展开，菜单切换按钮资源
 * @param row 用户点击的菜单行
 */
function handleRowClick(row: FlatMenuNode) {
  if (row.hasChildren) {
    subtree.toggleExpand(row.node.id)
    return
  }
  if (canShowButtons(row.node) && buttonCount(row.node) > 0) {
    subtree.toggleButtons(row.node)
  }
}

/**
 * 在菜单下新增按钮，并展开该菜单的按钮资源方便看到结果
 * @param node 要新增按钮的菜单
 */
function createButtonFor(node: SysMenuResult) {
  subtree.selectedMenuNode.value = node
  operate.button.create(node)
}

/** 菜单行的编辑、新增下级、新增按钮、租户覆写与更多操作，按单项权限隐藏 */
const rowActions = computed(() => createMenuTreeRowActions(t, {
  hasPerm: authStore.hasPerm,
  canManageButtons: props.ctx.capabilities.canManageButtons,
  onStatusChange: (node, next) => operate.status.handleOpenDialog(node, next),
  onEdit: node => operate.menu.editNode(node),
  onDelete: node => operate.remove.handleOpenDialog(node),
  onCreateChild: node => operate.menu.createSub(node),
  onCreateButton: createButtonFor,
  override: override && {
    canOverride: node => override.canOverride(node),
    onOverride: node => override.openOverride(node),
  },
}))
</script>

<template>
  <DataTableRoot class="h-full flex-1">
    <template #toolbar>
      <DataTableToolbar
        v-model:search="keyword"
        :table="tableCtx.table"
        :loading="roots.rootLoading.value"
        :search-placeholder="t('page.system.menu.menuSearchPlaceholder')"
        @refresh="roots.refresh"
      >
        <template #actions>
          <Button
            v-if="authStore.hasPerm('sys:menu:create')"
            size="sm"
            @click="operate.menu.createRoot()"
          >
            <Plus class="size-4" aria-hidden="true" />
            {{ t('page.system.menu.createRootMenu') }}
          </Button>
          <ResponsiveTabs
            v-if="subtree.domainTabsEnabled.value"
            :model-value="subtree.activeDomainTab.value"
            :options="domainOptions"
            :label="t('page.system.menu.domainFilterLabel')"
            @update:model-value="handleDomainTabChange"
          />
        </template>
        <template #tools>
          <ActionIconButton
            v-if="isMobile"
            :label="t(subtree.allExpanded.value ? 'common.collapseAll' : 'common.expandAll')"
            :tight="false"
            variant="ghost"
            @click="subtree.toggleExpandAll()"
          >
            <ChevronsDownUp v-if="subtree.allExpanded.value" class="size-4" aria-hidden="true" />
            <ChevronsUpDown v-else class="size-4" aria-hidden="true" />
          </ActionIconButton>
          <Button v-else variant="ghost" size="sm" @click="subtree.toggleExpandAll()">
            <ChevronsDownUp v-if="subtree.allExpanded.value" class="size-4" aria-hidden="true" />
            <ChevronsUpDown v-else class="size-4" aria-hidden="true" />
            {{ t(subtree.allExpanded.value ? 'common.collapseAll' : 'common.expandAll') }}
          </Button>
        </template>
      </DataTableToolbar>
    </template>

    <DataTableTable
      :table="tableCtx.table"
      :loading="roots.rootLoading.value"
      :show-footer="false"
      :virtual-scroll="{ enabled: true, gt: 80 }"
      @refresh="roots.refresh"
      @row-click="(row) => handleRowClick(row.original)"
    >
      <template #cell-name="{ row }">
        <div class="row w-full gap-1" :class="subtree.isDimmed(row.node) && MENU_DIMMED_CLASS">
          <Button
            v-if="row.hasChildren"
            type="button"
            variant="ghost"
            size="icon"
            class="tree-expand-trigger"
            :class="getTreeIndentClass(row.level)"
            :aria-label="t(subtree.effectiveExpandedIds.value.has(row.node.id) ? 'dataTable.collapse' : 'dataTable.expand')"
            @click.stop="subtree.toggleExpand(row.node.id)"
          >
            <ChevronDown v-if="subtree.effectiveExpandedIds.value.has(row.node.id)" class="size-3.5" aria-hidden="true" />
            <ChevronRight v-else class="size-3.5" aria-hidden="true" />
          </Button>
          <span
            v-else
            class="size-control-tight shrink-0"
            :class="getTreeIndentClass(row.level)"
          />
          <component :is="getIcon(row.node.icon)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span
            class="min-w-0 truncate"
            :class="isMenuDirectory(row.node.type) && 'font-medium'"
            :title="menuName(row.node)"
          >{{ menuName(row.node) }}</span>
          <span v-if="isHiddenMenu(row.node)" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.muted, 'shrink-0')">
            {{ t('page.system.menu.hiddenTag') }}
          </span>
          <span v-if="row.node.pluginId" :class="cn(BADGE_BASE_CLASS, TONE_CLASS.muted, 'shrink-0 font-mono')">
            {{ row.node.pluginId }}
          </span>
        </div>
      </template>

      <template #cell-routePath="{ row }">
        <span
          class="block truncate font-mono"
          :class="subtree.isDimmed(row.node) && MENU_DIMMED_CLASS"
          :title="row.node.routePath"
        >{{ toDisplayText(row.node.routePath) }}</span>
      </template>

      <template #cell-component="{ row }">
        <span
          class="block truncate font-mono text-muted-foreground"
          :class="subtree.isDimmed(row.node) && MENU_DIMMED_CLASS"
          :title="row.node.component"
        >{{ toDisplayText(row.node.component) }}</span>
      </template>

      <template #cell-buttonCount="{ row }">
        <div :class="subtree.isDimmed(row.node) && MENU_DIMMED_CLASS">
          <span v-if="isMenuDirectory(row.node.type)" class="text-caption-muted">
            {{ t('page.system.menu.menuCount', { total: menuCount(row.node) }) }}
          </span>
          <Button
            v-else-if="canShowButtons(row.node) && buttonCount(row.node) > 0"
            type="button"
            variant="link"
            size="sm"
            class="h-control-tight gap-1 px-1 text-xs font-normal"
            @click.stop="subtree.toggleButtons(row.node)"
          >
            {{ t('page.system.menu.buttonCount', { total: buttonCount(row.node) }) }}
            <ChevronDown v-if="subtree.selectedMenuNode.value?.id === row.node.id" class="size-3.5" aria-hidden="true" />
            <ChevronRight v-else class="size-3.5" aria-hidden="true" />
          </Button>
          <span v-else class="text-caption-muted">{{ t('page.system.menu.noButtons') }}</span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <DataTableRowActions :row="row.node" :actions="rowActions" class="justify-center" />
      </template>

      <template #context-menu="{ row }">
        <DataTableRowContextMenu :row="row.node" :actions="rowActions" />
      </template>

      <!-- 按钮资源在所属菜单行下展开 -->
      <template #expanded-row>
        <div class="bg-muted/30 p-tight">
          <MenuInlineButtonTable
            :ctx="ctx"
            :table-key="buttonTableKey"
            :show-domains="props.showDomains"
          />
        </div>
      </template>
    </DataTableTable>
  </DataTableRoot>
</template>
