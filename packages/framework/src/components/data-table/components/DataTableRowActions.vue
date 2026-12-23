<script setup lang="ts" generic="TRow">
import type { Component, ComponentPublicInstance, HTMLAttributes } from 'vue'
import type { DataTableRowAction, DataTableRowActionSlotProps } from '../types'
import { ChevronDown, Ellipsis, LoaderCircle } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { unrefElement } from '@vueuse/core'
import { computed, defineComponent, h, ref, shallowReactive, useSlots, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { getRowActionDisabledState, getRowActionTitle, getVisibleRowActions } from '../utils/row-action'
import DataTableRowActionMenu from './DataTableRowActionMenu.vue'

// 数据表格行操作区；可见操作超出上限时按配置顺序保留前几个，其余收进「更多」
defineOptions({ name: 'DataTableRowActions' })

const props = defineProps<Props>()

/** 行内操作可通过 `#action-<key>` 自定义呈现，折叠进更多菜单或右键菜单时自动回退到 `onClick` */
defineSlots<{
  [K in `action-${string}`]?: (props: DataTableRowActionSlotProps<TRow>) => unknown
}>()

interface Props {
  /** 当前行原始数据 */
  row: TRow
  /** 行操作配置数组 */
  actions: DataTableRowAction<TRow>[]
  /** 操作容器额外 class */
  class?: HTMLAttributes['class']
}

/** 行内最多放几个位置；可见操作不超过它时全部平铺，多出来时保留前几个，最后一个位置换成「更多」 */
interface InlineSlotLimit {
  /** 全部平铺的上限 */
  max: number
  /** 超出上限时平铺的个数 */
  keep: number
}

/** 桌面端最多 4 个位置：正好 4 个时平铺，超过时平铺 3 个加「更多」 */
const DESKTOP_INLINE_LIMIT: InlineSlotLimit = Object.freeze({ max: 4, keep: 3 })

/** 移动端操作列只放得下 2 个图标：超过时平铺 1 个加「更多」 */
const MOBILE_INLINE_LIMIT: InlineSlotLimit = Object.freeze({ max: 2, keep: 1 })

const { t } = useI18n()

const slots = useSlots()

/** 菜单和悬停提示共用的「更多」按钮 */
const moreButton = useTemplateRef<InstanceType<typeof Button>>('moreButton')

/** 小屏时把操作收入菜单 */
const { isMobile } = useViewport()

/** 按权限和互斥状态筛出的可见操作，配置顺序即平铺优先级 */
const visibleActions = computed(() => getVisibleRowActions(props.actions, props.row))

/** 当前屏幕的平铺上限 */
const inlineLimit = computed(() => isMobile.value ? MOBILE_INLINE_LIMIT : DESKTOP_INLINE_LIMIT)

/** 是否折叠操作 */
const isOverflowing = computed(() => visibleActions.value.length > inlineLimit.value.max)

/** 行内显示的操作 */
const inlineActions = computed(() =>
  isOverflowing.value
    ? visibleActions.value.slice(0, inlineLimit.value.keep)
    : visibleActions.value,
)

/** 按键索引当前行内显示的操作，供插槽内缓存的触发器实时读取最新配置 */
const inlineActionMap = computed(() => new Map(inlineActions.value.map(action => [action.key, action])))

/** 「更多」菜单中的操作 */
const overflowActions = computed(() =>
  isOverflowing.value
    ? visibleActions.value.slice(inlineLimit.value.keep)
    : [],
)

/** 配了 label 的操作显示文字；移动端只显示图标，避免操作列过宽 */
const showLabel = computed(() => !isMobile.value)

/** 正在执行的行内操作；如编辑前读取详情、下载文件，完成前按钮显示转圈并禁止重复点击 */
const pendingKey = ref<Nullable<string>>(null)

/** 收进「更多」的操作正在执行时，「更多」按钮转圈，避免菜单关闭后看不到进度 */
const isOverflowPending = computed(() =>
  overflowActions.value.some(action =>
    action.key === pendingKey.value || action.children?.some(child => child.key === pendingKey.value),
  ),
)

/** 按操作标识保存自定义行按钮，用于定位悬停提示 */
const slotAnchors = shallowReactive(new Map<string, HTMLElement>())

/**
 * 缓存插槽按钮的 DOM 引用，卸载或切换分支时移除
 *
 * @param key 操作标识
 * @param target 按钮组件实例或 DOM 元素，卸载时为空
 */
function setSlotAnchor(key: string, target: Element | ComponentPublicInstance | null) {
  const element: unknown = target instanceof Element
    ? target
    : target?.$el

  if (element instanceof HTMLElement)
    slotAnchors.set(key, element)
  else
    slotAnchors.delete(key)
}

/**
 * 判断调用方是否提供了 `#action-<key>` 行内扩展插槽
 *
 * @param key 操作标识
 * @returns 存在对应具名插槽时返回 true
 */
function hasActionSlot(key: string) {
  return Boolean(slots[`action-${key}`])
}

/**
 * 取操作在当前行的禁用状态
 *
 * @param action 行操作配置
 * @returns 是否禁用、禁用原因和是否使用原生 disabled
 */
function getDisabledState(action: DataTableRowAction<TRow>) {
  return getRowActionDisabledState(action, props.row)
}

/**
 * 行内按钮是否显示文字；移动端只显示图标
 *
 * @param action 行内显示的操作
 * @returns 配了 label 且不在移动端时返回 true
 */
function hasInlineLabel(action: DataTableRowAction<TRow>) {
  return showLabel.value && !!action.label
}

/**
 * 行内按钮的悬停提示；带禁用原因时显示原因，只有图标的按钮在原因前加上操作名
 *
 * @param action 行内显示的操作
 * @returns 提示文案，文字按钮在可用时不需要提示
 */
function getInlineTip(action: DataTableRowAction<TRow>) {
  const name = action.tip ?? action.label

  const iconOnly = !hasInlineLabel(action)

  const reason = getDisabledState(action).reason

  if (reason) {
    return iconOnly && name
      ? t('dataTable.disabledReason.withAction', { action: name, reason })
      : reason
  }
  return iconOnly ? name : undefined
}

/** 复用同一操作的触发器组件，避免行更新时关闭已打开的浮层 */
const slotTriggerCache = new Map<string, Component>()

/**
 * 获取或创建对应行操作的触发器组件，向按钮传递外层浮层属性并保留样式与悬停提示锚点
 *
 * @param key 操作标识
 * @returns 可直接渲染的触发器组件
 */
function getSlotTrigger(key: string): Component {
  // 1. 优先复用已缓存的触发器组件，保持组件引用稳定
  const cached = slotTriggerCache.get(key)

  if (cached) {
    return cached
  }

  // 2. 创建按最新行操作配置渲染的触发器组件并写入缓存
  const trigger = defineComponent({
    name: 'DataTableRowActionTrigger',
    inheritAttrs: false,
    /**
     * 向按钮传递外层浮层属性并按最新操作配置渲染触发器
     *
     * @param _props 组件入参
     * @param context 组件上下文，提取外层传入的属性
     */
    setup(_props, context) {
      return () => {
        const current = inlineActionMap.value.get(key)

        if (!current) {
          return null
        }

        const showText = hasInlineLabel(current)

        const title = getRowActionTitle(current)

        return h(TooltipTrigger, { ...context.attrs, asChild: true }, () =>
          h(Button, {
            'ref': (target: Element | ComponentPublicInstance | null) => setSlotAnchor(key, target),
            'type': 'button',
            'variant': 'ghost',
            'size': showText ? 'sm' : 'icon',
            'disabled': getDisabledState(current).disabled,
            'aria-label': title,
            'class': cn(
              showText ? 'table-action gap-1' : 'table-icon-action',
              current.destructive && 'danger-action-state',
              current.class,
            ),
            'onClick': (event: Event) => event.stopPropagation(),
          }, () => [
            current.icon
              ? h(current.icon, { 'class': 'size-3.5', 'aria-hidden': 'true' })
              : null,
            showText && current.label
              ? h('span', current.label)
              : null,
          ]))
      }
    },
  })

  slotTriggerCache.set(key, trigger)
  return trigger
}

/**
 * 组装传给 `#action-<key>` 插槽的行内操作上下文
 *
 * @param action 当前行操作配置
 * @returns 行数据、操作配置、按钮状态及触发器组件
 */
function getSlotProps(action: DataTableRowAction<TRow>): DataTableRowActionSlotProps<TRow> {
  return {
    row: props.row,
    action,
    title: getRowActionTitle(action),
    destructive: Boolean(action.destructive),
    disabled: getDisabledState(action).disabled,
    trigger: getSlotTrigger(action.key),
  }
}

/**
 * 行操作点击；阻止冒泡，行点击事件不应被触发
 * `onClick` 返回 Promise 时记下执行中的操作，按钮据此显示转圈
 *
 * @param action 用户点击的行操作
 * @param event 当前点击事件，用来阻止继续触发行点击
 */
async function handleActionClick(action: DataTableRowAction<TRow>, event: Event) {
  // 1. 阻止事件冒泡触发整行点击；带原因的禁用项不执行回调并保持菜单打开
  event.stopPropagation()

  if (getDisabledState(action).reason) {
    event.preventDefault()
    return
  }

  // 2. 执行行操作回调，返回 Promise 时记录进行中状态以显示加载动画
  const result = action.onClick?.(props.row, event)

  if (!(result instanceof Promise)) {
    return
  }
  pendingKey.value = action.key
  try {
    await result
  }
  finally {
    if (pendingKey.value === action.key) {
      pendingKey.value = null
    }
  }
}
</script>

<template>
  <!-- 行操作按钮组 -->
  <div :class="cn('row-inline max-w-full justify-end gap-1', props.class)">
    <template v-for="action in inlineActions" :key="action.key">
      <!-- 有下级操作：收纳至下拉菜单；菜单关闭后气泡没有可挂的按钮，需要确认的菜单项通过 onClick 打开弹窗 -->
      <DropdownMenu v-if="action.children?.length" :open="getDisabledState(action).reason ? false : undefined">
        <Tooltip>
          <TooltipTrigger as-child>
            <DropdownMenuTrigger as-child>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                :disabled="getDisabledState(action).nativeDisabled"
                :aria-disabled="getDisabledState(action).reason ? true : undefined"
                :aria-label="getRowActionTitle(action)"
                :class="cn('table-action', hasInlineLabel(action) ? 'gap-1' : 'gap-0.5 px-1.5 has-[>svg]:px-1.5', action.destructive && 'danger-action-state', action.class)"
                @click.stop
              >
                <component :is="action.icon" v-if="action.icon" class="size-3.5" aria-hidden="true" />
                <span v-if="hasInlineLabel(action)">{{ action.label }}</span>
                <ChevronDown class="size-3.5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent v-if="getInlineTip(action)">
            {{ getInlineTip(action) }}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" class="w-36">
          <DataTableRowActionMenu :row="props.row" :actions="action.children" menu="dropdown" @select="handleActionClick" />
        </DropdownMenuContent>
      </DropdownMenu>

      <!-- 行内扩展插槽：由业务组件决定弹出气泡或其他浮层；带禁用原因时回退到底部普通按钮展示禁用提示 -->
      <Tooltip v-else-if="hasActionSlot(action.key) && !getDisabledState(action).reason">
        <slot :name="`action-${action.key}`" v-bind="getSlotProps(action)" />
        <TooltipContent
          v-if="getInlineTip(action) && slotAnchors.get(action.key)"
          :reference="slotAnchors.get(action.key)"
        >
          {{ getInlineTip(action) }}
        </TooltipContent>
      </Tooltip>

      <!-- 单个操作：图标按钮悬停显示操作名，带禁用原因时显示原因 -->
      <Tooltip v-else>
        <TooltipTrigger as-child>
          <Button
            type="button"
            variant="ghost"
            :size="hasInlineLabel(action) ? 'sm' : 'icon'"
            :disabled="getDisabledState(action).nativeDisabled || pendingKey === action.key"
            :aria-disabled="getDisabledState(action).reason ? true : undefined"
            :aria-busy="pendingKey === action.key ? true : undefined"
            :aria-label="getRowActionTitle(action)"
            :class="cn(hasInlineLabel(action) ? 'table-action gap-1' : 'table-icon-action', action.destructive && 'danger-action-state', action.class)"
            @click="(event: Event) => handleActionClick(action, event)"
          >
            <LoaderCircle v-if="pendingKey === action.key" aria-hidden="true" class="size-3.5 motion-safe:animate-spin" />
            <component :is="action.icon" v-else-if="action.icon" class="size-3.5" aria-hidden="true" />
            <span v-if="hasInlineLabel(action)">{{ action.label }}</span>
          </Button>
        </TooltipTrigger>
        <!-- label 已内联显示且可用时不再弹同名 tooltip；图标态优先用 tip，没配 tip 时用 label -->
        <TooltipContent v-if="getInlineTip(action)">
          {{ getInlineTip(action) }}
        </TooltipContent>
      </Tooltip>
    </template>

    <!-- 超出平铺上限的操作 -->
    <DropdownMenu v-if="overflowActions.length">
      <Tooltip>
        <TooltipTrigger as-child>
          <DropdownMenuTrigger as-child>
            <Button
              ref="moreButton"
              type="button"
              variant="ghost"
              size="icon"
              class="table-icon-action"
              :disabled="isOverflowPending"
              :aria-busy="isOverflowPending ? true : undefined"
              :aria-label="t('dataTable.more')"
              @click.stop
            >
              <LoaderCircle v-if="isOverflowPending" aria-hidden="true" class="size-3.5 motion-safe:animate-spin" />
              <Ellipsis v-else class="size-3.5" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{{ t('dataTable.more') }}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent :reference="unrefElement(moreButton) ?? undefined" align="end" class="w-36">
        <DataTableRowActionMenu :row="props.row" :actions="overflowActions" menu="dropdown" @select="handleActionClick" />
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
