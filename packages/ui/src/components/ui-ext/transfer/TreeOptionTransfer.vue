<script setup lang="ts" generic="T extends TreeTransferOption & TreeBranch<T>">
import type { FlatTreeNode, TreeBranch } from '@panova/utils/tree'
import type { HTMLAttributes } from 'vue'
import type { TransferOptionValue, TreeTransferOption } from './types'
import { ArrowRightLeft, Check, ChevronRight, ChevronsDownUp, ChevronsUpDown } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { useTree } from '@panova/utils/composables/useTree'
import { filterTree, flattenTree, flattenTreeWithContext, getTreeIndentClass } from '@panova/utils/tree'
import { createReusableTemplate } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ActionIconButton } from '../action-icon-button'
import TransferColumn from './TransferColumn.vue'
import { matchTransferOption, useTransferModel } from './useTransferModel'

// 树形穿梭选择器：候选和已选都按树展示，选部门、岗位这类层级数据用
defineOptions({ name: 'TreeOptionTransfer' })

const props = withDefaults(defineProps<{
  /** 已选值集合；空数组等价于全部未选 */
  modelValue?: TransferOptionValue[]
  /** 树形可选项，子项放在 `children` 中 */
  tree?: T[]
  /** 左栏标题 */
  sourceTitle?: string
  /** 右栏标题 */
  targetTitle?: string
  /** 搜索框占位符，默认 `common.search` */
  searchPlaceholder?: string
  /** 左右两栏的最小高度样式 */
  columnMinHeight?: string
  /** 在纵向排列的父容器中占满剩余高度，左右两栏随容器拉伸并在栏内滚动 */
  fill?: boolean
  /** 整个选择区域的额外样式类 */
  class?: HTMLAttributes['class']
}>(), {
  modelValue: () => [],
  tree: () => [],
  sourceTitle: '',
  targetTitle: '',
  fill: false,
})

const emit = defineEmits<{
  /** 当前树中全部已选节点值 */
  'update:modelValue': [value: TransferOptionValue[]]
}>()

/** 调用方可在已选栏行尾追加操作 */
defineSlots<{
  /** 已选栏行尾扩展槽，常用于主项或负责人等业务标记 */
  'assigned-actions'?: (props: { option: T }) => unknown
}>()

/** 两栏共用的选项主体：主文案、次级文案和说明 */
const [DefineOptionBody, OptionBody] = createReusableTemplate<{ option: TreeTransferOption }>()

/** 两栏共用的展开按钮，没有下级的行保留占位 */
const [DefineExpandTrigger, ExpandTrigger] = createReusableTemplate<{
  row: FlatTreeNode<T>
  expanded: boolean
  toggle: (value: TransferOptionValue) => void
}>()

const { t } = useI18n()

/** 两种穿梭框共用选中集合和回写动作 */
const { selectedSet, emitModel, setSelected } = useTransferModel(props, emit)

/** 候选树的搜索词独立于已选树 */
const leftKeyword = ref('')

/** 已选树的搜索词独立于候选树 */
const rightKeyword = ref('')

/** 右栏手动展开的节点集合 */
const rightExpanded = ref<Set<TransferOptionValue>>(new Set())

/**
 * 收集树中带下级的节点值
 *
 * @param nodes 树节点
 * @param onlyDisabled 只收集禁用的分组节点
 * @returns 节点值集合
 */
function collectGroupValues(nodes: T[], onlyDisabled = false): Set<TransferOptionValue> {
  return new Set(flattenTree(nodes, (node, ctx) => ctx.hasChildren && (!onlyDisabled || node.disabled)
    ? node.value
    : null))
}

/** 搜索时自动展开结果，暂时禁用全部展开按钮 */
const isLeftSearching = computed(() => leftKeyword.value.trim().length > 0)

/** 左栏搜索时保留符合条件的节点及其所有上级 */
const leftFilteredTree = computed<T[]>(() => isLeftSearching.value
  ? filterTree<T>(props.tree, node => matchTransferOption(node, leftKeyword.value))
  : props.tree)

/** 候选栏当前过滤树中的可展开节点集合 */
const leftExpandable = computed(() => collectGroupValues(leftFilteredTree.value))

/** 候选栏的展开状态，全部展开只处理当前过滤树中的节点 */
const {
  expandedIds: leftExpanded,
  isAllExpanded: isLeftAllExpanded,
  toggleExpand: handleToggleLeftExpand,
  toggleExpandAll: handleToggleLeftExpandAll,
} = useTree<TransferOptionValue>(() => leftExpandable.value)

// 树引用更换时才清空搜索并恢复默认展开：禁用分组默认展开以展示可选子项，避免节点字段变化把用户的展开状态清掉
watch(() => props.tree, () => {
  leftKeyword.value = ''
  rightKeyword.value = ''
  leftExpanded.value = collectGroupValues(props.tree, true)
  rightExpanded.value = new Set()
}, { immediate: true })

/** 记录每个节点对应的所有上级节点，用于已选栏自动展开 */
const valueToAncestors = computed(() => {
  const map = new Map<TransferOptionValue, TransferOptionValue[]>()

  /**
   * 遍历树并记录每个节点的祖先链，供选中项自动展开
   * @param nodes 当前递归层的树节点
   * @param ancestors 当前层节点共享的祖先业务值
   */
  const walk = (nodes: TreeTransferOption[], ancestors: TransferOptionValue[]) => {
    for (const node of nodes) {
      map.set(node.value, ancestors)

      const children = node.children ?? []

      if (children.length > 0) {
        walk(children, [...ancestors, node.value])
      }
    }
  }

  walk(props.tree, [])
  return map
})

/** 新增选中项时，把它的所有上级节点加入已选栏展开集合 */
watch(
  () => props.modelValue,
  (next, prev) => {
    const prevSet = new Set(prev)

    const added = next.filter(v => !prevSet.has(v))

    if (added.length === 0) {
      return
    }

    // 保留用户手动展开状态并补入新节点祖先；新选中节点可能没有出现在当前树中
    const merged = new Set(rightExpanded.value)

    for (const id of added) {
      for (const a of valueToAncestors.value.get(id) ?? []) {
        merged.add(a)
      }
    }
    rightExpanded.value = merged
  },
)

/** 搜索时展开包含结果的全部分支，否则按用户的展开状态 */
const leftExpandedAggregate = computed(() => isLeftSearching.value
  ? leftExpandable.value
  : leftExpanded.value)

/** 把左栏树转换成逐行数据，同时保留层级和是否有子节点 */
const leftRows = computed(() =>
  flattenTreeWithContext<T>(leftFilteredTree.value, {
    shouldDescend: node => leftExpandedAggregate.value.has(node.value),
  }),
)

/** 右栏只保留已选节点及其所有上级，再应用右栏独立搜索词 */
const rightFilteredTree = computed<T[]>(() => {
  const trimmed = filterTree<T>(props.tree, node => selectedSet.value.has(node.value))

  if (!rightKeyword.value.trim()) {
    return trimmed
  }
  return filterTree<T>(trimmed, node => matchTransferOption(node, rightKeyword.value))
})

/** 右栏同时展开用户手动打开的节点和已选项的所有上级 */
const rightExpandedAggregate = computed<Set<TransferOptionValue>>(() => {
  if (rightKeyword.value.trim()) {
    return collectGroupValues(rightFilteredTree.value)
  }

  // 当前树中找不到的已选值没有可展开祖先
  const set = new Set(rightExpanded.value)

  for (const id of selectedSet.value) {
    for (const a of valueToAncestors.value.get(id) ?? []) {
      set.add(a)
    }
  }
  return set
})

/** 把右栏树转换成逐行数据，同时保留层级和是否有子节点 */
const rightRows = computed(() =>
  flattenTreeWithContext<T>(rightFilteredTree.value, {
    shouldDescend: node => rightExpandedAggregate.value.has(node.value),
  }),
)

/** 原树中实际可选的节点值，即未禁用的节点；两栏计数和中间的已选、总数都按它计，不数禁用的分组 */
const selectableValues = computed(() => new Set(flattenTree(props.tree, node => node.disabled ? null : node.value)))

/** 当前已选中且实际可选的节点数 */
const selectedCount = computed(() => [...selectedSet.value].filter(value => selectableValues.value.has(value)).length)

/** 候选栏计数：符合搜索词、尚未选择的可选节点，不随展开收起变化 */
const leftCount = computed(() => flattenTree(leftFilteredTree.value, node =>
  selectableValues.value.has(node.value) && !selectedSet.value.has(node.value)
    ? node.value
    : null).length)

/** 已选栏计数：符合搜索词的已选可选节点，不随展开收起变化 */
const rightCount = computed(() => flattenTree(rightFilteredTree.value, node =>
  selectableValues.value.has(node.value) && selectedSet.value.has(node.value)
    ? node.value
    : null).length)

/**
 * 展开按钮的读屏名称
 *
 * @param expanded 节点当前是否展开
 * @param label 节点名称
 * @returns 「收起」或「展开」加节点名称
 */
function expandLabel(expanded: boolean, label: string): string {
  return `${t(expanded ? 'common.collapseAll' : 'common.expandAll')} ${label}`
}

/**
 * 点击右栏节点时切换展开状态；自动展开的节点也允许手动收起
 *
 * @param value 要展开或收起的节点值
 */
function handleToggleRightExpand(value: TransferOptionValue) {
  // 用户操作只修改手动展开集合，节点即使被自动展开，点击后仍可收起
  const next = new Set(rightExpanded.value)

  if (rightExpandedAggregate.value.has(value)) {
    next.delete(value)
  }
  else {
    next.add(value)
  }
  rightExpanded.value = next
}

/**
 * 节点本身不可用或已经选中时，不允许再次选择
 *
 * @param node 要检查的候选节点
 * @returns 该节点是否不允许选择
 */
function isLeftRowDisabled(node: T): boolean {
  return Boolean(node.disabled) || selectedSet.value.has(node.value)
}

/**
 * 点击可选节点时选中；不可选择的分组节点仍可展开或收起
 *
 * @param node 用户点击的候选节点
 * @param hasChildren 当前节点是否还有下级
 */
function handleLeftRowClick(node: T, hasChildren: boolean) {
  if (!isLeftRowDisabled(node)) {
    setSelected(node.value, true)
    return
  }
  if (hasChildren) {
    handleToggleLeftExpand(node.value)
  }
}

/** 批量加入候选栏当前可见且未禁用的节点 */
function handleAddAllVisible() {
  const next = new Set(selectedSet.value)

  for (const row of leftRows.value) {
    if (!row.node.disabled) {
      next.add(row.node.value)
    }
  }
  emitModel(next)
}

/** 批量移除已选栏当前可见且未禁用的节点 */
function handleRemoveAllVisible() {
  const next = new Set(selectedSet.value)

  for (const row of rightRows.value) {
    if (!row.node.disabled && selectedSet.value.has(row.node.value)) {
      next.delete(row.node.value)
    }
  }
  emitModel(next)
}

/** 候选栏是否还有可批量加入的节点 */
const hasAddable = computed(() =>
  leftRows.value.some(row => !row.node.disabled && !selectedSet.value.has(row.node.value)),
)

/** 已选栏是否还有可批量移除的节点 */
const hasRemovable = computed(() =>
  rightRows.value.some(row => !row.node.disabled && selectedSet.value.has(row.node.value)),
)

/** 全部展开按钮根据候选栏状态切换文案 */
const expandToggleLabel = computed(() =>
  isLeftAllExpanded.value
    ? t('common.collapseAll')
    : t('common.expandAll'),
)

/** 左右两栏的高度样式：铺满容器时取消默认最小高度，避免撑破父容器 */
const columnHeightClass = computed(() => props.columnMinHeight ?? (props.fill ? 'min-h-0' : 'min-h-120'))
</script>

<template>
  <div
    :class="cn(
      'grid grid-cols-1 gap-tight sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]',
      props.fill && 'min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:grid-rows-1',
      props.class,
    )"
  >
    <DefineOptionBody v-slot="{ option }">
      <div class="col min-w-0 flex-1">
        <div class="truncate font-medium">
          {{ option.label }}
          <span v-if="option.subLabel" class="ml-1 font-mono text-caption-muted">
            {{ option.subLabel }}
          </span>
        </div>
        <div v-if="option.description" class="truncate text-caption-muted">
          {{ option.description }}
        </div>
      </div>
    </DefineOptionBody>
    <DefineExpandTrigger v-slot="{ row, expanded, toggle }">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        class="tree-expand-trigger"
        :class="!row.hasChildren && 'invisible'"
        :tabindex="row.hasChildren ? 0 : -1"
        :aria-label="expandLabel(expanded, row.node.label)"
        :aria-expanded="expanded"
        @click.stop="toggle(row.node.value)"
      >
        <ChevronRight class="size-3.5 transition-transform" :class="expanded && 'rotate-90'" />
      </Button>
    </DefineExpandTrigger>

    <!-- 左栏：候选树，顶部能一键展开收起，还有"全部加入" -->
    <TransferColumn
      v-model:keyword="leftKeyword"
      :class="columnHeightClass"
      :title="props.sourceTitle"
      :count="leftCount"
      :empty="leftRows.length === 0"
      :search-placeholder="props.searchPlaceholder"
    >
      <template #actions>
        <div class="row-inline gap-tight">
          <ActionIconButton
            :label="expandToggleLabel"
            :disabled="leftExpandable.size === 0 || isLeftSearching"
            @click="handleToggleLeftExpandAll"
          >
            <component :is="isLeftAllExpanded ? ChevronsDownUp : ChevronsUpDown" aria-hidden="true" />
          </ActionIconButton>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="transfer-toolbar-action"
            :disabled="!hasAddable"
            @click="handleAddAllVisible"
          >
            {{ t('transfer.addAll') }}
          </Button>
        </div>
      </template>
      <div
        v-for="row in leftRows"
        :key="String(row.node.value)"
        :class="cn(
          'group choice-row',
          getTreeIndentClass(row.level),
          isLeftRowDisabled(row.node) && 'text-muted-foreground opacity-70',
          isLeftRowDisabled(row.node) && !row.hasChildren && 'cursor-not-allowed',
        )"
        @click="handleLeftRowClick(row.node, row.hasChildren)"
      >
        <ExpandTrigger :row="row" :expanded="leftExpandedAggregate.has(row.node.value)" :toggle="handleToggleLeftExpand" />
        <Button
          type="button"
          variant="ghost"
          class="tree-label-trigger h-auto min-h-control-spacious font-normal"
          :disabled="isLeftRowDisabled(row.node) && !row.hasChildren"
          :aria-label="isLeftRowDisabled(row.node) && row.hasChildren
            ? expandLabel(leftExpandedAggregate.has(row.node.value), row.node.label)
            : t('transfer.addOne', { label: row.node.label })"
          :aria-expanded="isLeftRowDisabled(row.node) && row.hasChildren ? leftExpandedAggregate.has(row.node.value) : undefined"
          @click.stop="handleLeftRowClick(row.node, row.hasChildren)"
        >
          <OptionBody :option="row.node" />
        </Button>
        <Check v-if="selectedSet.has(row.node.value)" class="size-4 shrink-0 text-primary" />
      </div>
    </TransferColumn>
    <!-- 中间：方向图标和已选/可选总数计数 -->
    <aside class="row-center gap-tight text-muted-foreground sm:col sm:min-w-12 sm:pt-14">
      <ArrowRightLeft class="size-5" />
      <div :class="cn(BADGE_BASE_CLASS, 'bg-muted')">
        {{ selectedCount }} / {{ selectableValues.size }}
      </div>
    </aside>
    <!-- 右栏：已选树，未选中的上级只做占位撑出层级 -->
    <TransferColumn
      v-model:keyword="rightKeyword"
      :class="columnHeightClass"
      :title="props.targetTitle"
      :count="rightCount"
      :empty="rightRows.length === 0"
      :search-placeholder="props.searchPlaceholder"
    >
      <template #actions>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="transfer-toolbar-action danger-action-state"
          :disabled="!hasRemovable"
          @click="handleRemoveAllVisible"
        >
          {{ t('transfer.removeAll') }}
        </Button>
      </template>
      <!-- 已选中的节点可点击取消，行尾带扩展槽；未选中的上级以灰色占位保持层级，不可选择 -->
      <div
        v-for="row in rightRows"
        :key="String(row.node.value)"
        :class="cn(
          selectedSet.has(row.node.value) ? 'group choice-row' : 'option-row min-h-control-spacious text-muted-foreground',
          getTreeIndentClass(row.level),
          selectedSet.has(row.node.value) && row.node.disabled && 'pointer-events-none opacity-60',
        )"
        @click="selectedSet.has(row.node.value) && !row.node.disabled && setSelected(row.node.value, false)"
      >
        <ExpandTrigger :row="row" :expanded="rightExpandedAggregate.has(row.node.value)" :toggle="handleToggleRightExpand" />
        <template v-if="selectedSet.has(row.node.value)">
          <Button
            type="button"
            variant="ghost"
            class="tree-label-trigger h-auto min-h-control-spacious font-normal"
            :disabled="row.node.disabled"
            :aria-label="t('transfer.removeOne', { label: row.node.label })"
            @click.stop="setSelected(row.node.value, false)"
          >
            <OptionBody :option="row.node" />
          </Button>
          <div class="row-inline gap-tight" @click.stop>
            <slot name="assigned-actions" :option="row.node" />
          </div>
        </template>
        <template v-else>
          <span class="size-4 shrink-0" />
          <div class="min-w-0 flex-1 truncate">
            {{ row.node.label }}
          </div>
        </template>
      </div>
    </TransferColumn>
  </div>
</template>
