<script setup lang="ts">
import type { TenantMenuSelectState } from '../composables/useTenantMenuSelection'
import type { TenantModuleChange, TenantModuleNode, TenantModuleNodeState } from '../shared/tenant-module'
import { ChevronRight } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { DICT_TYPE } from '@panova/framework/enums'
import { TriStateCheckbox } from '@panova/ui/components/ui-ext/tri-state-checkbox'
import { Button } from '@panova/ui/components/ui/button'
import { getIcon } from '@panova/ui/lib/icons'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { getTreeIndentClass } from '@panova/utils/tree'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 租户模块开通树：勾选目录时整块业务一起开通或关闭，叶子菜单单独控制是否启用
defineOptions({ name: 'TenantModuleTree' })

const props = withDefaults(defineProps<{
  /** 当前租户的模块树及选择操作 */
  module: TenantMenuSelectState
  /** 只读模式，仅允许展开浏览，禁止修改勾选 */
  readonly?: boolean
}>(), {
  readonly: false,
})

const { t } = useI18n()

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 菜单类型沿用角色授权页的字典标签 */
const typeDict = useDict(DICT_TYPE.MENU_TYPE)

interface TenantModuleTreeRow {
  node: TenantModuleNode
  level: number
  hasChildren: boolean
  isVisible: boolean
  isExpanded: boolean
  state: TenantModuleNodeState
  change: Nullable<TenantModuleChange>
  activatedCount: number
  availableCount: number
}

/** 变化标记的文案与配色 */
const CHANGE_DISPLAY: Record<TenantModuleChange, { labelKey: string, class: string }> = {
  added: { labelKey: 'page.system.tenant.moduleAdded', class: TONE_CLASS.success },
  removed: { labelKey: 'page.system.tenant.moduleRemoved', class: TONE_CLASS.destructive },
}

/** 目录统计下级开通数量，叶子菜单展示自身开通状态 */
const flatRows = computed<TenantModuleTreeRow[]>(() => {
  const result: TenantModuleTreeRow[] = []

  const matchedIds = props.module.matchedIds.value

  /**
   * 按深度优先顺序展平模块树，并记录层级和祖先可见性
   * @param nodes 当前层级的模块节点
   * @param level 当前递归层级
   * @param parentVisible 祖先目录是否可见
   */
  const walk = (nodes: TenantModuleNode[], level: number, parentVisible: boolean) => {
    for (const node of nodes) {
      const descendantTotal = props.module.descendantCount(node)

      // 筛选结果全部展开，不受手动展开状态影响，避免匹配项被折叠目录隐藏
      const isExpanded = matchedIds !== null || props.module.expandedIds.value.has(node.id)

      result.push({
        node,
        level,
        hasChildren: node.children.length > 0,
        isVisible: matchedIds
          ? matchedIds.has(node.id)
          : parentVisible,
        isExpanded,
        state: props.module.getNodeState(node),
        change: props.module.getChange(node),
        activatedCount: descendantTotal > 0
          ? props.module.selectedDescendantCount(node)
          : Number(props.module.isChecked(node.id)),
        availableCount: descendantTotal > 0
          ? descendantTotal
          : 1,
      })

      walk(node.children, level + 1, parentVisible && isExpanded)
    }
  }

  walk(props.module.assignableTree.value, 0, true)
  return result
})

/**
 * 点击目录名称切换展开；页面名称和复选框都可切换勾选
 * 筛选结果已显示所有匹配项及其路径，此时不切换目录展开状态
 *
 * @param row 用户点击的模块行
 */
function handleRowClick(row: TenantModuleTreeRow) {
  if (row.hasChildren && props.module.matchedIds.value === null)
    props.module.toggleExpand(row.node.id)
}

/**
 * 勾选目录可切换整块业务：未全部启用时全部启用，已全部启用时全部停用
 *
 * @param node 用户勾选的模块节点
 */
function handleToggleNode(node: TenantModuleNode) {
  if (props.readonly || props.module.loading.value) {
    return
  }
  props.module.toggleModule(node, props.module.getNodeState(node) !== 'checked')
}
</script>

<template>
  <!-- 与角色授权树使用相同的表头、行高和分隔线，勾选状态只由复选框表达 -->
  <div class="col min-h-0 flex-1 overflow-auto">
    <div class="sticky top-0 z-10 row h-control min-w-xl shrink-0 gap-tight border-b bg-muted px-tight text-label-muted">
      <span class="min-w-0 flex-1">{{ t('fields.name') }}</span>
      <span class="w-16 shrink-0 text-center">{{ t('page.system.tenant.moduleType') }}</span>
      <span class="w-28 shrink-0 text-right">{{ t('page.system.tenant.moduleFilterLabel') }}</span>
    </div>
    <div class="min-w-xl shrink-0">
      <div
        v-for="row in flatRows"
        v-show="row.isVisible"
        :key="row.node.id"
        class="row h-control-spacious gap-tight border-b border-border/40 px-tight text-sm last:border-b-0 hover:bg-accent"
      >
        <Button
          v-if="row.hasChildren"
          type="button"
          variant="ghost"
          size="icon"
          class="tree-expand-trigger"
          :class="getTreeIndentClass(row.level)"
          :disabled="props.module.matchedIds.value !== null"
          :aria-expanded="row.isExpanded"
          :aria-label="menuName(row.node)"
          @click.stop="props.module.toggleExpand(row.node.id)"
        >
          <ChevronRight
            class="size-3.5 transition-transform"
            :class="row.isExpanded && 'rotate-90'"
            aria-hidden="true"
          />
        </Button>
        <span v-else class="size-control-tight shrink-0" :class="getTreeIndentClass(row.level)" />

        <TriStateCheckbox
          class="shrink-0"
          :model-value="row.state === 'indeterminate' ? 'indeterminate' : row.state === 'checked'"
          :disabled="props.readonly || props.module.loading.value"
          :aria-label="t('page.system.tenant.toggleModule', { name: menuName(row.node) })"
          @update:model-value="() => handleToggleNode(row.node)"
          @click.stop
        />
        <Button
          type="button"
          variant="ghost"
          class="tree-label-trigger h-control-spacious py-0"
          :class="props.readonly && !row.hasChildren && 'cursor-default'"
          :aria-expanded="row.hasChildren ? row.isExpanded : undefined"
          :disabled="props.module.loading.value"
          @click="row.hasChildren ? handleRowClick(row) : handleToggleNode(row.node)"
        >
          <component
            :is="getIcon(row.node.icon)"
            class="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1 truncate">
            {{ menuName(row.node) }}
          </span>

          <span
            v-if="row.change"
            class="shrink-0" :class="[BADGE_BASE_CLASS, CHANGE_DISPLAY[row.change].class]"
          >
            {{ t(CHANGE_DISPLAY[row.change].labelKey) }}
          </span>
        </Button>

        <span class="row-center w-16 shrink-0">
          <span :class="[BADGE_BASE_CLASS, typeDict.colorClass(row.node.type)]">
            {{ typeDict.label(row.node.type) }}
          </span>
        </span>
        <span class="w-28 shrink-0 text-right text-caption-muted">
          {{ row.hasChildren ? t('page.system.tenant.moduleItemState', {
            current: row.activatedCount,
            total: row.availableCount,
          }) : t(row.state === 'checked' ? 'page.system.tenant.moduleFilterOn' : 'page.system.tenant.moduleFilterOff') }}
        </span>
      </div>
    </div>
  </div>
</template>
