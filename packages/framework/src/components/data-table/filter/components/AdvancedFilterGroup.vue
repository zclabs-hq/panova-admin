<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { FilterGroupDraft, FilterNodeDraft } from '../types'
import { GripVertical, ListPlus, Plus, Trash } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FILTER_EXPRESSION_LOGIC, FILTER_EXPRESSION_NODE_TYPE } from '@panova/framework/enums'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { VueDraggable } from '@panova/ui/components/ui-ext/draggable'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { cn } from '@panova/ui/lib/cn'
import { isEnumValue } from '@panova/utils/value'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { injectAdvancedFilterEditor } from '../composables/useAdvancedFilterEditor'
import { FILTER_GROUP_MAX_DEPTH } from '../constants'
import { containsRequiredRule } from '../required-query'
import AdvancedFilterRule from './AdvancedFilterRule.vue'

// 高级筛选里一层条件组，组和规则可以再往下嵌
defineOptions({ name: 'AdvancedFilterGroup' })

const props = withDefaults(defineProps<{
  /** 当前分组草稿 */
  group: FilterGroupDraft
  /** 当前分组是否为根分组 */
  root?: boolean
  /** 根分组为 1，最多嵌套 FILTER_GROUP_MAX_DEPTH 层 */
  depth?: number
}>(), {
  root: false,
  depth: 1,
})

/** 根分组的附加操作插槽 */
defineSlots<{
  /** 根分组顶部右侧操作区 */
  actions?: () => unknown
}>()

const { t } = useI18n()

/** 条件组合方式字典 */
const logicDict = useDict(DICT_TYPE.FILTER_EXPRESSION_LOGIC)

/** 面板提供的草稿状态、编辑操作和替换用语 */
const { ctx, terms } = injectAdvancedFilterEditor()

/** 还没到最大层数时才能继续添加子分组 */
const canAddGroup = computed(() => props.depth < FILTER_GROUP_MAX_DEPTH)

/** 当前分组对应的校验错误 */
const error = computed(() => ctx.validationErrors.value[props.group.key])

/** 分组是否已有子规则或子分组 */
const hasChildren = computed(() => props.group.children.length > 0)

/** 必填查询规则不能随整个分组删除 */
const hasRequiredRule = computed(() => containsRequiredRule(props.group, ctx.fields.value))

/** 根分组空态不重复显示校验错误 */
const visibleError = computed(() => props.root && !hasChildren.value
  ? undefined
  : error.value)

/** 组内规则的 AND 与 OR 选项 */
const logicOptions = computed<SelectOption[]>(() => logicDict.options.value)

/**
 * 把拖拽后的子节点顺序写回当前分组
 * @param nodes 拖拽完成后的子节点顺序
 */
function handleChildrenUpdate(nodes: FilterNodeDraft[]) {
  ctx.reorderNodes(props.group.key, nodes)
}

/**
 * 只接受 AND 或 OR，更新当前分组的匹配逻辑
 * @param value 逻辑选择器返回的新值
 */
function handleLogicChange(value: Nullable<string | number | boolean | ''>) {
  if (isEnumValue(FILTER_EXPRESSION_LOGIC, value)) {
    ctx.updateLogic(props.group.key, value)
  }
}
</script>

<template>
  <section
    :id="`advanced-filter-${props.group.key}`"
    :class="cn(
      'col gap-tight',
      !props.root && 'rounded-md border bg-muted/20 p-tight sm:ml-tight',
      visibleError && 'border-destructive/60',
    )"
    :data-filter-node="props.root ? undefined : ''"
    :data-invalid="visibleError != null ? true : undefined"
  >
    <header :class="cn('row flex-wrap gap-tight', props.root && 'rounded-md bg-muted/30')">
      <div v-if="!props.root" class="row gap-1">
        <Button
          data-filter-drag
          type="button"
          variant="ghost"
          size="icon-sm"
          class="cursor-grab text-muted-foreground active:cursor-grabbing"
          :aria-label="t('advancedFilter.dragGroup')"
        >
          <GripVertical aria-hidden="true" />
        </Button>
        <ActionIconButton
          :label="t('advancedFilter.deleteGroup')"
          :tight="false"
          variant="ghost"
          class="danger-action-state"
          :disabled="hasRequiredRule"
          @click="ctx.removeNode(props.group.key)"
        >
          <Trash aria-hidden="true" />
        </ActionIconButton>
      </div>
      <span class="text-label-muted">
        {{ props.root ? (terms?.rootTitle ?? t('advancedFilter.filterRules')) : t('advancedFilter.ruleGroup') }}
      </span>
      <OptionSelect
        :model-value="props.group.logic"
        :options="logicOptions"
        search-mode="none"
        :disabled="hasRequiredRule"
        class="w-36"
        @update:model-value="handleLogicChange"
      />

      <div class="row flex-wrap gap-tight">
        <Button
          type="button"
          variant="outline"
          size="sm"
          :disabled="ctx.fields.value.length === 0"
          @click="ctx.addRule(undefined, props.group.key)"
        >
          <Plus data-icon="inline-start" aria-hidden="true" />
          {{ t('advancedFilter.addRule') }}
        </Button>
        <Button
          v-if="canAddGroup"
          type="button"
          variant="outline"
          size="sm"
          @click="ctx.addGroup(props.group.key)"
        >
          <ListPlus data-icon="inline-start" aria-hidden="true" />
          {{ t('advancedFilter.addGroup') }}
        </Button>
      </div>

      <div v-if="props.root" class="ml-auto row flex-wrap gap-tight">
        <slot name="actions" />
      </div>
    </header>

    <VueDraggable
      v-if="hasChildren"
      :model-value="props.group.children"
      :animation="150"
      handle="[data-filter-drag]"
      class="col gap-tight"
      @update:model-value="handleChildrenUpdate"
    >
      <template v-for="child in props.group.children" :key="child.key">
        <AdvancedFilterRule v-if="child.nodeType === FILTER_EXPRESSION_NODE_TYPE.RULE" :rule="child" />
        <AdvancedFilterGroup v-else :group="child" :depth="props.depth + 1" />
      </template>
    </VueDraggable>
    <Button
      type="button"
      variant="outline"
      size="sm"
      :disabled="ctx.fields.value.length === 0"
      :class="cn(
        'h-control w-full border-dashed font-normal',
        visibleError ? 'border-destructive/60 text-destructive' : 'text-muted-foreground',
      )"
      @click="ctx.addRule(undefined, props.group.key)"
    >
      {{ t(hasChildren ? 'advancedFilter.clickToAddRule' : 'advancedFilter.emptyGroup') }}
    </Button>

    <p v-if="visibleError" class="text-xs text-destructive">
      {{ visibleError }}
    </p>
  </section>
</template>
