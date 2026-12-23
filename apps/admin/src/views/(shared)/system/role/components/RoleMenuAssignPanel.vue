<script setup lang="ts">
import type { SysRoleResult } from '@panova/framework/service/api'
import type { RoleMenuTreeNode, UseRoleMenuAssignReturn } from '../composables/useRoleMenuAssign'
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, RotateCcw, Save } from '@lucide/vue'
import { DataTableToolbar } from '@panova/framework/components/data-table'
import { EmptyState, LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { ConfirmDialog } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { DICT_TYPE, isMenuPage } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Checkbox } from '@panova/ui/components/ui/checkbox'
import { Label } from '@panova/ui/components/ui/label'
import { cn } from '@panova/ui/lib/cn'
import { getIcon } from '@panova/ui/lib/icons'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toDisplayText } from '@panova/utils/display'
import { getTreeIndentClass } from '@panova/utils/tree'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

interface Props {
  /** 当前选中角色；为空时显示授权引导 */
  role?: Nullable<SysRoleResult>
  /** 菜单树加载、勾选和保存，由角色页创建 */
  ctx: UseRoleMenuAssignReturn
}

// 角色菜单和按钮权限分配面板
defineOptions({ name: 'RoleMenuAssignPanel' })

const props = withDefaults(defineProps<Props>(), { role: null })

const { t } = useI18n()

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 菜单类型的本地化标签与颜色 */
const typeDict = useDict(DICT_TYPE.MENU_TYPE)

/** 页面传入的菜单授权状态 */
const roleMenuAssign = props.ctx

/** 按名称或权限码筛选菜单树 */
const menuKeyword = ref('')

/** 还原未保存勾选前的确认状态 */
const { state: restoreConfirmOpen, setTrue: showRestoreConfirm, setFalse: hideRestoreConfirm } = useBoolean()

// 选中角色时加载已授权菜单；无角色时清空勾选态
watch(() => props.role?.id, (roleId) => {
  hideRestoreConfirm()
  if (roleId) {
    void roleMenuAssign.loadAssignedMenuIds(roleId)
    return
  }
  roleMenuAssign.resetSelection()
}, { immediate: true })

/** 保存当前角色的菜单与按钮授权 */
async function handleSubmitRoleMenuAssignment() {
  if (!props.role) {
    return
  }
  await roleMenuAssign.submitAssign(props.role.id)
}

/** 弹出还原确认，避免误操作丢失未保存的勾选改动 */
function handleRestoreRoleMenuAssignment() {
  if (!props.role) {
    return
  }
  showRestoreConfirm()
}

/** 确认后恢复已保存快照，保留树的展开状态和滚动位置 */
function handleConfirmRestore() {
  if (!props.role) {
    hideRestoreConfirm()
    return
  }
  roleMenuAssign.restoreSelection(props.role.id)
  hideRestoreConfirm()
}

/**
 * 判断指定菜单或按钮是否已授权
 *
 * @param id 要检查的菜单或按钮 ID
 * @returns 已授权时返回 true
 */
function isChecked(id: string): boolean {
  return roleMenuAssign.selectedIds.value.has(id)
}

/** 每个节点的授权数量包含自身、按钮和全部下级 */
const selection = computed(() => {
  const counts = new Map<string, { state: boolean | 'indeterminate', buttons: number }>()

  const selected = roleMenuAssign.selectedIds.value

  /**
   * 先汇总子树，再计算当前节点的半选状态
   * @param node 菜单节点
   */
  function count(node: RoleMenuTreeNode) {
    const buttons = node.buttons.filter(button => selected.has(button.id)).length

    const state = { total: 1 + node.buttons.length, checked: buttons + Number(selected.has(node.id)) }

    for (const child of node.children) {
      const childState = count(child)

      state.total += childState.total
      state.checked += childState.checked
    }
    counts.set(node.id, {
      state: checkState(state.checked, state.total),
      buttons,
    })
    return state
  }

  let total = 0
  let checked = 0

  for (const root of roleMenuAssign.treeNodes.value) {
    const state = count(root)

    total += state.total
    checked += state.checked
  }
  return { counts, total, checked }
})

interface FlatNode {
  node: RoleMenuTreeNode
  level: number
  hasChildren: boolean
}

/** 搜索命中按钮或子菜单时保留祖先，每个节点只判断一次 */
const matchingIds = computed(() => {
  const keyword = menuKeyword.value.trim().toLowerCase()

  if (!keyword)
    return null

  const ids = new Set<string>()

  /**
   * 按名称或权限码匹配菜单和按钮
   * @param menu 菜单或按钮
   */
  const hit = (menu: Pick<RoleMenuTreeNode, 'name' | 'i18nKey' | 'permission'>) =>
    [
      menuName(menu),
      menu.name,
      menu.permission,
    ].some(value => (value ?? '').toLowerCase().includes(keyword))

  /**
   * 记录匹配的节点及其上级
   * @param node 菜单节点
   */
  function visit(node: RoleMenuTreeNode) {
    node.children.forEach(visit)
    if (hit(node) || node.buttons.some(hit) || node.children.some(child => ids.has(child.id)))
      ids.add(node.id)
  }

  roleMenuAssign.treeNodes.value.forEach(visit)
  return ids
})

/** 只渲染当前可见的菜单，勾选和提交仍使用完整授权树 */
const flatNodes = computed(() => {
  const result: FlatNode[] = []

  const matches = matchingIds.value

  /**
   * 按展开顺序收集可见行
   * @param list 当前层级的节点
   * @param level 缩进层级
   */
  function walk(list: RoleMenuTreeNode[], level: number) {
    for (const node of list) {
      if (matches && !matches.has(node.id))
        continue
      result.push({ node, level, hasChildren: node.children.length > 0 })
      if (matches || roleMenuAssign.expandedIds.value.has(node.id))
        walk(node.children, level + 1)
    }
  }

  walk(roleMenuAssign.treeNodes.value, 0)
  return result
})

/**
 * 所有菜单和按钮都未勾选时不显示半选
 * @param checked 已选数量
 * @param total 可选总数
 */
function checkState(checked: number, total: number): boolean | 'indeterminate' {
  return checked > 0 && checked < total
    ? 'indeterminate'
    : checked > 0
}

/** 顶部勾选状态包含当前未展开的菜单 */
const masterCheckState = computed(() => checkState(selection.value.checked, selection.value.total))

/** 菜单树是否已经展开全部包含子节点的目录 */
const isAllExpanded = computed(() => {
  const expanded = roleMenuAssign.expandedIds.value

  return roleMenuAssign.treeNodes.value.some(node => node.children.length)
    && roleMenuAssign.treeNodes.value.every(function expandedTree(node): boolean {
      return !node.children.length || (expanded.has(node.id) && node.children.every(expandedTree))
    })
})

/** 在“全部展开”和“全部折叠”之间切换菜单树 */
function handleToggleExpandAll() {
  if (isAllExpanded.value) {
    roleMenuAssign.collapseAll()
    return
  }
  roleMenuAssign.expandAll()
}

/**
 * 点击目录时切换子树展开状态；点击菜单时在当前行下展开或收起按钮权限
 *
 * @param item 用户点击的菜单节点
 */
function handleTreeNodeClick(item: FlatNode) {
  if (isMenuPage(item.node.type)) {
    roleMenuAssign.selectTreeNode(item.node.id)
    return
  }
  if (item.hasChildren) {
    roleMenuAssign.toggleExpand(item.node.id)
  }
}
</script>

<template>
  <!-- 工具栏保留外扩焦点环，菜单列表在内部滚动 -->
  <section class="col min-h-0 min-w-0 flex-1 gap-tight">
    <DataTableToolbar
      v-model:search="menuKeyword"
      :search-placeholder="t('page.system.role.assignMenuSearch')"
    >
      <template #actions>
        <LoadingButton
          :loading="roleMenuAssign.submitting.value"
          :disabled="!props.role || roleMenuAssign.loading.value"
          @click="handleSubmitRoleMenuAssignment"
        >
          <template #icon>
            <Save aria-hidden="true" />
          </template>
          {{ t('common.save') }}
        </LoadingButton>
        <Button
          variant="ghost"
          size="sm"
          class="danger-action-state"
          :disabled="!props.role || roleMenuAssign.loading.value || roleMenuAssign.submitting.value"
          :title="t('page.system.role.assignMenuRestoreHint')"
          @click="handleRestoreRoleMenuAssignment"
        >
          <RotateCcw class="size-4" aria-hidden="true" />
          {{ t('page.system.role.assignMenuRestore') }}
        </Button>
      </template>
      <template #tools>
        <ActionIconButton
          variant="outline"
          :tight="false"
          :disabled="!props.role || roleMenuAssign.loading.value"
          :label="isAllExpanded ? t('common.collapseAll') : t('common.expandAll')"
          @click="handleToggleExpandAll"
        >
          <component :is="isAllExpanded ? ChevronsDownUp : ChevronsUpDown" aria-hidden="true" />
        </ActionIconButton>
      </template>
    </DataTableToolbar>

    <EmptyState
      v-if="!props.role"
      class="min-h-0 flex-1"
      :text="t('page.system.role.authorizationEmpty')"
    />
    <!-- 表头和授权行共用滚动区域，窄屏保留菜单名称的可读宽度 -->
    <!-- 已有菜单树时切换角色：顶边进度条加旧树淡化；还没有树时显示骨架行 -->
    <div v-else :aria-busy="roleMenuAssign.loading.value" class="relative col min-h-0 flex-1 overflow-hidden rounded-md border">
      <LoadingBar v-if="roleMenuAssign.loading.value && roleMenuAssign.treeNodes.value.length > 0" />
      <section
        :inert="roleMenuAssign.loading.value"
        :class="cn(
          'col min-h-0 flex-1 overflow-auto transition-opacity duration-200',
          roleMenuAssign.loading.value && roleMenuAssign.treeNodes.value.length > 0 && 'opacity-50 delay-150',
        )"
      >
        <!-- 列表头：主全选与列标题让授权树读起来像一张表，列宽与下方行严格对齐 -->
        <div
          v-if="roleMenuAssign.treeNodes.value.length > 0"
          class="sticky top-0 z-10 row h-control min-w-xl shrink-0 gap-tight border-b bg-muted px-tight text-label-muted"
        >
          <span class="size-5 shrink-0" />
          <Checkbox
            :model-value="masterCheckState"
            :aria-label="t('page.system.role.assignMenuSelectAll')"
            @update:model-value="(value) => roleMenuAssign.toggleAll(Boolean(value))"
            @click.stop
          />
          <span class="min-w-0 flex-1">{{ t('page.system.role.assignMenuTreeTitle') }}</span>
          <span class="w-16 shrink-0 text-center">{{ t('page.system.role.menuType') }}</span>
          <span class="w-28 shrink-0 text-right">{{ t('page.system.role.assignMenuButtonsTitle') }}</span>
        </div>
        <div
          class="min-w-xl shrink-0"
        >
          <LoadingState v-if="roleMenuAssign.treeNodes.value.length === 0 && roleMenuAssign.loading.value" :rows="8" class="p-base" />
          <div v-else-if="roleMenuAssign.treeNodes.value.length === 0" class="state-empty-muted">
            {{ t('common.empty') }}
          </div>
          <div v-else>
            <div
              v-for="item in flatNodes"
              :key="item.node.id"
              class="border-b border-border/40 last:border-b-0"
            >
              <div
                :class="cn(
                  'group row h-control-spacious gap-tight px-tight text-sm transition-colors',
                  roleMenuAssign.selectedTreeNodeId.value === item.node.id
                    ? 'bg-selection font-medium text-selection-foreground'
                    : 'hover:bg-accent',
                )"
              >
                <Button
                  v-if="item.hasChildren"
                  type="button"
                  variant="ghost"
                  size="icon"
                  class="tree-expand-trigger"
                  :class="getTreeIndentClass(item.level)"
                  :aria-label="t(roleMenuAssign.expandedIds.value.has(item.node.id) ? 'common.collapseAll' : 'common.expandAll')"
                  @click="roleMenuAssign.toggleExpand(item.node.id)"
                >
                  <ChevronRight
                    class="size-3.5 transition-transform"
                    :class="roleMenuAssign.expandedIds.value.has(item.node.id) && 'rotate-90'"
                    aria-hidden="true"
                  />
                </Button>
                <span
                  v-else
                  class="size-control-tight shrink-0"
                  :class="getTreeIndentClass(item.level)"
                />
                <Checkbox
                  :aria-label="menuName(item.node)"
                  :model-value="selection.counts.get(item.node.id)?.state ?? false"
                  @update:model-value="(value) => roleMenuAssign.toggleTreeNode(item.node, Boolean(value))"
                  @click.stop
                />
                <Button
                  type="button"
                  variant="ghost"
                  class="tree-label-trigger h-control-spacious"
                  :aria-expanded="isMenuPage(item.node.type) ? roleMenuAssign.selectedTreeNodeId.value === item.node.id : roleMenuAssign.expandedIds.value.has(item.node.id)"
                  @click="handleTreeNodeClick(item)"
                >
                  <component :is="getIcon(item.node.icon)" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="min-w-0 flex-1 truncate">{{ menuName(item.node) }}</span>
                </Button>
                <span class="row-center w-16 shrink-0">
                  <span :class="cn(BADGE_BASE_CLASS, typeDict.colorClass(item.node.type))">
                    {{ typeDict.label(item.node.type) }}
                  </span>
                </span>
                <div class="row w-28 shrink-0 justify-end">
                  <Button
                    v-if="isMenuPage(item.node.type)"
                    type="button"
                    variant="link"
                    size="sm"
                    class="h-control-tight gap-1 px-1 text-xs font-normal"
                    @click="roleMenuAssign.selectTreeNode(item.node.id)"
                  >
                    {{ t('page.system.role.assignMenuButtonsAuthorized', {
                      current: selection.counts.get(item.node.id)?.buttons ?? 0,
                      total: item.node.buttons.length,
                    }) }}
                    <ChevronDown
                      v-if="roleMenuAssign.selectedTreeNodeId.value === item.node.id"
                      class="size-3.5"
                      aria-hidden="true"
                    />
                    <ChevronRight v-else class="size-3.5" aria-hidden="true" />
                  </Button>
                  <span v-else class="text-muted-foreground">-</span>
                </div>
              </div>

              <!-- 按钮资源展开在所属菜单行下，缩进跟随菜单层级 -->
              <!-- 左侧竖线用于标记与父级的关系 -->
              <section
                v-if="roleMenuAssign.selectedTreeNodeId.value === item.node.id"
                class="px-tight pb-tight"
                :class="getTreeIndentClass(item.level)"
              >
                <div class="border-l border-border/70 pl-base">
                  <div v-if="item.node.buttons.length === 0" class="py-base text-description-muted">
                    {{ t('page.system.role.assignMenuButtonsEmpty') }}
                  </div>
                  <div
                    v-else
                    class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-tight py-tight"
                  >
                    <Label
                      v-for="btn in item.node.buttons"
                      :key="btn.id"
                      class="min-h-control-spacious cursor-pointer items-start gap-tight rounded-md p-tight text-sm leading-normal font-normal transition-colors"
                      :class="isChecked(btn.id) ? 'option-row-selected' : 'interactive-muted'"
                    >
                      <Checkbox
                        class="mt-0.5 shrink-0"
                        :model-value="isChecked(btn.id)"
                        @update:model-value="(value) => roleMenuAssign.toggleId(btn.id, Boolean(value))"
                      />
                      <span class="col min-w-0 flex-1 gap-0.5 leading-tight">
                        <span
                          class="truncate font-medium"
                          :title="menuName(btn)"
                        >{{ menuName(btn) }}</span>
                        <span
                          class="truncate font-mono text-caption-muted"
                          :title="toDisplayText(btn.permission)"
                        >{{ toDisplayText(btn.permission) }}</span>
                      </span>
                    </Label>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 还原前二次确认：恢复快照会丢弃当前未保存的勾选改动 -->
    <ConfirmDialog
      v-model:open="restoreConfirmOpen"
      :title="t('page.system.role.assignMenuRestoreConfirmTitle')"
      :message="t('page.system.role.assignMenuRestoreConfirmMessage')"
      :destructive="false"
      :loading="roleMenuAssign.loading.value"
      :ok-text="t('page.system.role.assignMenuRestore')"
      @confirm="handleConfirmRestore"
    />
  </section>
</template>
