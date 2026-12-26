<script setup lang="ts" generic="TOption extends SelectOption = SelectOption, TMultiple extends boolean = false">
import type { AcceptableValue } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import type { OptionSearchMode, SelectOption } from './types'
import { Check, ChevronsUpDown } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
} from '@panova/ui/components/ui/combobox'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { useFieldPlaceholder } from '@panova/ui/composables/useFieldPlaceholder'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isPresent } from '@panova/utils/value'
import { computed, nextTick, ref, useAttrs, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClearableControl } from '../clearable'

// 选择器：单选和多选共用 Combobox，搜索模式由 searchMode 显式区分
defineOptions({ name: 'OptionSelect', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** 当前值；单选为空时表示未选择，多选始终为数组 */
  modelValue?: TMultiple extends true ? TOption['value'][] : Nullable<TOption['value'] | ''>
  /** 可选项，也可以直接传入 `useDict().options` */
  options?: readonly TOption[]
  /** 多选时保持面板展开；布尔属性保留泛型推断，不改成纯 boolean 类型 */
  multiple?: TMultiple
  /** 没有选择时显示的占位文字 */
  placeholder?: string
  /** 搜索框占位文案，默认使用通用搜索文案 */
  searchPlaceholder?: string
  /** 搜索模式：默认 local 始终提供本地过滤，none 关闭搜索，auto 按选项数启用，remote 由调用方查询 */
  searchMode?: OptionSearchMode
  /** 是否展示“全部”项，默认关闭；只在单选生效，不能解释为多选全选 */
  showAll?: boolean
  /** “全部”选项的文案，默认使用通用文案 */
  allLabel?: string
  /** “全部”选项右侧的提示，只在下拉列表中显示 */
  allHint?: string
  /** 选择框大小：xs 紧凑高度（h-control-tight），sm 常规高度（h-control），md 宽松高度（h-control-spacious） */
  size?: 'xs' | 'sm' | 'md'
  /** 是否禁用整个选择框 */
  disabled?: boolean
  /** 有业务值时展示清除按钮，默认不展示；清除后单选写回空字符串，多选写回空数组 */
  clearable?: boolean
  /** 正在加载远程选项 */
  loading?: boolean
  /** 下拉面板相对按钮的对齐方式 */
  align?: 'start' | 'center' | 'end'
  /** 整个选择框的额外样式类，默认占满可用宽度 */
  class?: HTMLAttributes['class']
  /** 下拉内容的额外样式类 */
  contentClass?: HTMLAttributes['class']
  /** 选项列表容器的额外样式类，用于调整行距 */
  groupClass?: HTMLAttributes['class']
  /** 多行选项根据内容调整高度，适用于名称和说明分开显示的列表 */
  multiline?: boolean
  /** 单个选项行的额外样式类，用于时、分等需要更松行高的列表 */
  itemClass?: HTMLAttributes['class']
}>(), {
  options: () => [],
  searchMode: 'local',
  showAll: false,
  size: 'sm',
  clearable: false,
  loading: false,
  align: 'start',
})

const emit = defineEmits<{
  /** 选项原始业务值，单选可为空，多选始终是数组 */
  'update:modelValue': [payload: TMultiple extends true ? TOption['value'][] : Nullable<TOption['value'] | ''>]
  /** 用户主动清除当前选项 */
  'clear': []
  /** 远程搜索模式下的关键词 */
  'search': [keyword: string]
  /** 面板打开后可加载远程候选项 */
  'open': []
}>()

/** 调用方可替换触发器、选项行和面板各状态区域 */
defineSlots<{
  /** 触发按钮，接收打开状态、当前标签和占位文字 */
  trigger: (props: { open: boolean, label: string, placeholder: string }) => unknown
  /** 选项列表前的自定义内容 */
  header: () => unknown
  /** 单个选项行，接收选项和选中状态 */
  option: (props: { option: TOption, selected: boolean }) => unknown
  /** 无匹配选项时显示的内容 */
  empty: () => unknown
  /** 选项列表后的自定义内容 */
  footer: () => unknown
}>()

type OptionSelectModel = TMultiple extends true ? TOption['value'][] : Nullable<TOption['value'] | ''>

/**
 * 泛型 multiple 在运行时分支里无法收窄，这里把已按模式产出的值回写给调用方
 *
 * @param payload 单选空值或业务值，或多选数组
 */
function emitModel(payload: TOption['value'][] | Nullable<TOption['value'] | ''>) {
  // eslint-disable-next-line panova-source/no-type-assertion -- TMultiple 是泛型，运行时判断出单选或多选后，TS 也不会据此收窄条件类型 OptionSelectModel
  emit('update:modelValue', payload as OptionSelectModel)
}

const { t } = useI18n()

/** Combobox 面板的打开状态 */
const { state: open, setValue: setOpen } = useBoolean()

/** 所有分组共用一个滚动容器，打开时在容器内定位选中项 */
const optionListRef = ref<HTMLElement | null>(null)

/** 当前展开周期是否已定位选中项，异步选项到达后需补一次定位 */
const {
  state: selectedRevealedForOpen,
  setTrue: markSelectedRevealed,
  setFalse: resetSelectedReveal,
} = useBoolean()

/** 选项超过该数量时，auto 模式才展示搜索框 */
const SEARCH_THRESHOLD = 8

/** “全部”项仅在选择器内部使用，避免把空值交给 Combobox */
const ALL_VALUE = '__ALL__'

/** 未传“全部”文案时使用通用翻译 */
const effectiveAllLabel = computed(() => props.allLabel ?? t('common.all'))

/** 触发按钮和自定义插槽共用的未选择提示 */
const effectivePlaceholder = useFieldPlaceholder('select', props)

const attrs = useAttrs()

/** 触发按钮的无障碍名称；调用方传了字符串 aria-label 时优先使用，否则读占位文字 */
const triggerAriaLabel = computed(() => {
  const label = attrs['aria-label']

  return typeof label === 'string'
    ? label
    : effectivePlaceholder.value
})

/** 未指定搜索提示时才使用默认文案 */
const effectiveSearchPlaceholder = computed(() => props.searchPlaceholder ?? t('common.searchPlaceholder'))

/** 泛型 multiple 不会被编译成 Boolean，模板里只写 `multiple` 时传入空字符串，因此 true 和空字符串都按多选处理 */
const isMultiple = computed(() => {
  const value: unknown = props.multiple

  return value === true || value === ''
})

/** “全部”仅在单选模式出现 */
const showAllOption = computed(() => !isMultiple.value && props.showAll)

/** 内部“全部”选项随语言变化更新标签 */
const allOption = computed<SelectOption>(() => ({
  label: effectiveAllLabel.value,
  value: ALL_VALUE,
}))

/** 按标题归组，未设置标题的选项保持原有顺序，不显示组名 */
const optionGroups = computed(() => Map.groupBy(props.options, option => option.groupLabel ?? ''))

/** 当前业务值转换成选项键集合供列表勾选 */
const selectedKeys = computed(() => {
  if (isMultiple.value) {
    return new Set(multipleValues().map(optionKey))
  }
  if (!isPresent(props.modelValue)) {
    return new Set<string>()
  }
  return new Set([
    optionKey(props.modelValue),
  ])
})

/** 按选项键索引的候选项；回写时按键找回原选项以保留业务值类型，多选时也用来保留尚未加载的业务值 */
const optionsByKey = computed(() => new Map(props.options.map(option => [
  optionKey(option.value),
  option,
])))

/** 按业务值找回当前候选项对象 */
const selectedOptions = computed(() =>
  props.options.filter(option => selectedKeys.value.has(optionKey(option.value))),
)

/** 多选拼接标签；单选显示当前项或“全部” */
const triggerLabel = computed(() => {
  if (isMultiple.value) {
    return selectedOptions.value.map(option => option.label).join('、')
  }
  if (showAllOption.value && !isPresent(props.modelValue)) {
    return effectiveAllLabel.value
  }
  return selectedOptions.value[0]?.label ?? ''
})

/** 仅 none 隐藏搜索框；auto 在候选项超过阈值时展示，local 与 remote 始终展示 */
const showSearch = computed(() => {
  if (props.searchMode === 'none') {
    return false
  }
  if (props.searchMode === 'local' || props.searchMode === 'remote') {
    return true
  }
  return props.options.length > SEARCH_THRESHOLD
})

/** 远程搜索由调用方过滤，隐藏搜索框时也不做本地过滤 */
const ignoreFilter = computed(() => props.searchMode === 'remote' || !showSearch.value)

/** 仅有实际业务值且可编辑时提供清除按钮 */
const showClear = computed(() => {
  if (!props.clearable || props.disabled) {
    return false
  }
  if (isMultiple.value) {
    return multipleValues().length > 0
  }
  return isPresent(props.modelValue)
})

/** 选择框尺寸对应项目统一控件高度 */
const sizeClass = computed(() => ({ xs: 'h-control-tight', sm: 'h-control', md: 'h-control-spacious' })[props.size])

/** Combobox 接收选项对象，多选为数组、单选为单个对象 */
const comboboxValue = computed(() => {
  if (isMultiple.value) {
    return selectedOptions.value
  }
  if (showAllOption.value && !isPresent(props.modelValue)) {
    return allOption.value
  }
  return selectedOptions.value[0]
})

/**
 * 比较时统一转成字符串，避免数字 1 和字符串“1”无法匹配
 *
 * @param value 选项值或单选的当前值；后者的类型是泛型条件类型，排除空值后 TS 仍认不出它是 SelectOptionValue，所以参数用 unknown
 * @returns 用来比较选项的字符串
 */
function optionKey(value: unknown): string {
  return String(value)
}

/**
 * 读取多选当前值；单选调用时返回空数组，避免把联合类型扩散到调用方
 *
 * @returns 当前已选值数组
 */
function multipleValues(): TOption['value'][] {
  return Array.isArray(props.modelValue)
    ? props.modelValue
    : []
}

/**
 * 按选项值比较对象，避免 options 刷新后引用变化导致选中态丢失
 *
 * @param left 左侧选项
 * @param right 右侧选项
 * @returns 两个选项是否表示同一业务值
 */
function compareOptions(left: unknown, right: unknown): boolean {
  if (!isSelectOption(left) || !isSelectOption(right)) {
    return left === right
  }
  return optionKey(left.value) === optionKey(right.value)
}

/**
 * Combobox 内部值是选项对象；基础值不能直接用来比较
 *
 * @param value Combobox 回传的候选项
 * @returns 是否为带 value 的选项对象
 */
function isSelectOption(value: unknown): value is SelectOption {
  return typeof value === 'object' && value !== null && 'value' in value && 'label' in value
}

/**
 * 判断某个业务选项是否已被选中
 *
 * @param option 当前渲染的选项
 * @returns 是否选中
 */
function isSelected(option: TOption): boolean {
  return selectedKeys.value.has(optionKey(option.value))
}

/**
 * 本地搜索同时匹配组名和选项文本，选项文本优先使用 searchText
 *
 * @param option 当前候选项
 * @returns 用于本地过滤的文本
 */
function optionSearchText(option: TOption): string {
  const text = option.searchText || [option.label, option.hint].filter(Boolean).join(' ')

  return option.groupLabel
    ? `${option.groupLabel} ${text}`
    : text
}

/**
 * 把 Combobox 内部的选项对象还原为调用方需要的原始值类型
 *
 * @param value Combobox 回写的选项或选项数组
 */
function handleModelUpdate(value: AcceptableValue) {
  // 1. 多选模式：保留远程尚未加载的已选值，并合并当前候选中命中的业务值
  if (isMultiple.value) {
    const selected = selectedOptionsFromCombobox(value)

    const unknownValues = multipleValues().filter(item => !optionsByKey.value.has(optionKey(item)))

    const knownValues = selected.flatMap((item) => {
      const option = optionsByKey.value.get(optionKey(item.value))

      return option
        ? [option.value]
        : []
    })

    emitModel([
      ...unknownValues,
      ...knownValues,
    ])
    return
  }

  // 2. 单选模式：按选项键找回原始候选项，选中“全部”或未命中时按空串回写
  const selected = selectedOptionsFromCombobox(value)[0]

  const option = selected && optionsByKey.value.get(optionKey(selected.value))

  emitModel(option ? option.value : '')
}

/**
 * 清空后按模式写回空值或空数组，并通知调用处
 */
function handleClear() {
  emitModel(isMultiple.value
    ? []
    : '')
  emit('clear')
}

/**
 * Combobox 可能回写数组，也可能回写单个对象（多选的首选项也会这样），这里统一收成选项列表
 *
 * @param value Combobox 回写的选项或选项数组
 * @returns 可识别的选项列表
 */
function selectedOptionsFromCombobox(value: AcceptableValue): SelectOption[] {
  if (Array.isArray(value)) {
    return value.filter(isSelectOption)
  }
  return isSelectOption(value)
    ? [value]
    : []
}

/**
 * 远程模式只把输入变化交给业务层；本地过滤由 Combobox 自己完成
 *
 * @param value 当前搜索框文本
 */
function handleSearchInput(value: string) {
  if (props.searchMode === 'remote') {
    emit('search', value)
  }
}

/**
 * 将本轮 open 内第一个已选业务项滚入列表可视区
 * 没有选中项时停止定位并保持在顶部；选中项的 DOM 尚未生成时，等选项更新后再定位
 */
function revealSelectedOption() {
  // 1. 面板未打开、本次打开已定位过或无选中项时跳过
  if (!open.value || selectedRevealedForOpen.value) {
    return
  }
  if (selectedKeys.value.size === 0) {
    markSelectedRevealed()
    return
  }

  // 2. 查找首个已选中项并滚动到列表可视区域
  const selectedOption = optionListRef.value?.querySelector('[data-option-item][data-state="checked"]')

  if (!(selectedOption instanceof HTMLElement)) {
    return
  }
  selectedOption.scrollIntoView({ block: 'nearest', behavior: 'auto' })
  markSelectedRevealed()
}

/** 打开后或异步 options 到位后，排到 DOM 更新再尝试定位 */
function scheduleRevealSelectedOption() {
  void nextTick(() => {
    revealSelectedOption()
  })
}

/**
 * 关闭面板时清空关键词，避免下次打开残留上一次条件
 *
 * @param value 面板是否打开
 */
function handleOpenChange(value: boolean) {
  setOpen(value)
  resetSelectedReveal()
  if (value) {
    emit('open')
    scheduleRevealSelectedOption()
    return
  }
  if (props.searchMode === 'remote') {
    emit('search', '')
  }
}

// 异步选项加载完成后，重新定位 Reka 未自动高亮的当前项
watch(
  () => props.options,
  () => {
    if (!open.value || selectedRevealedForOpen.value) {
      return
    }
    scheduleRevealSelectedOption()
  },
)
</script>

<template>
  <Combobox
    :model-value="comboboxValue"
    :multiple="isMultiple"
    :by="compareOptions"
    :open="open"
    :disabled="props.disabled"
    :ignore-filter="ignoreFilter"
    :reset-search-term-on-select="!isMultiple"
    @update:model-value="handleModelUpdate"
    @update:open="handleOpenChange"
  >
    <ComboboxAnchor as-child class="w-full">
      <ClearableControl
        :clearable="showClear"
        trailing-icon
        :disabled="props.disabled"
        :class="cn('row w-full', props.class)"
        @clear="handleClear"
      >
        <ComboboxTrigger v-bind="$attrs" as-child :aria-label="triggerAriaLabel">
          <slot name="trigger" :open="open" :label="triggerLabel" :placeholder="effectivePlaceholder">
            <Button
              type="button"
              variant="outline"
              :size="props.size === 'md' ? 'default' : 'sm'"
              role="combobox"
              :data-placeholder="triggerLabel.length === 0 ? '' : undefined"
              :aria-expanded="open"
              :disabled="props.disabled"
              :class="cn('w-full min-w-0 justify-between px-tight font-normal', sizeClass)"
            >
              <span class="min-w-0 flex-1 truncate text-left">
                {{ triggerLabel.length > 0 ? triggerLabel : effectivePlaceholder }}
              </span>
              <ChevronsUpDown class="size-4 shrink-0 opacity-50" />
            </Button>
          </slot>
        </ComboboxTrigger>
      </ClearableControl>
    </ComboboxAnchor>

    <!-- 下拉面板至少与触发器同宽，选项较长时按内容加宽，避免名称和提示被截断 -->
    <ComboboxList
      :align="props.align"
      :class="cn('w-max max-w-[min(28rem,calc(100vw-var(--spacing-shell)))] min-w-(--reka-combobox-trigger-width) p-0', props.contentClass)"
    >
      <ComboboxInput
        v-if="showSearch"
        auto-focus
        :placeholder="effectiveSearchPlaceholder"
        :display-value="() => ''"
        class="h-control rounded-none border-0 border-b px-tight focus-visible:ring-0"
        @update:model-value="handleSearchInput"
      />

      <slot name="header" />

      <div v-if="props.loading && props.options.length === 0" class="option-list p-1">
        <Skeleton class="h-control w-full" />
        <Skeleton class="h-control w-3/4" />
        <Skeleton class="h-control w-2/3" />
      </div>

      <template v-else>
        <ComboboxEmpty class="p-tight text-caption-muted">
          <slot name="empty">
            {{ t('common.noResults') }}
          </slot>
        </ComboboxEmpty>

        <div
          ref="optionListRef"
          :class="cn('col max-h-72 gap-0.5 overflow-y-auto p-1', props.groupClass)"
        >
          <ComboboxItem
            v-if="showAllOption"
            :value="allOption"
            :text-value="allOption.label"
            :class="cn('select-option-row', props.itemClass)"
          >
            <span class="min-w-0 flex-auto truncate">{{ allOption.label }}</span>
            <span v-if="props.allHint" class="min-w-0 shrink-[3] truncate font-mono text-caption-muted">{{ props.allHint }}</span>
            <ComboboxItemIndicator>
              <Check class="size-4" />
            </ComboboxItemIndicator>
          </ComboboxItem>

          <ComboboxGroup
            v-for="[heading, items] in optionGroups"
            :key="heading"
            :heading="heading"
            class="option-list shrink-0 p-0"
          >
            <ComboboxItem
              v-for="option in items"
              :key="optionKey(option.value)"
              :value="option"
              :disabled="option.disabled"
              :text-value="optionSearchText(option)"
              data-option-item
              :class="cn(props.multiline ? 'option-row h-auto min-h-control w-full select-option-state py-tight text-left' : 'select-option-row', props.itemClass)"
            >
              <slot name="option" :option="option" :selected="isSelected(option)">
                <component
                  :is="option.icon"
                  v-if="option.icon"
                  class="size-4 shrink-0"
                />
                <!-- 下拉面板达到最大宽度后，优先缩短提示，尽量显示完整名称 -->
                <span class="min-w-0 flex-auto truncate">{{ option.label }}</span>
                <span v-if="option.hint" class="min-w-0 shrink-[3] truncate font-mono text-caption-muted">{{ option.hint }}</span>
              </slot>
              <ComboboxItemIndicator>
                <Check class="size-4" />
              </ComboboxItemIndicator>
            </ComboboxItem>
          </ComboboxGroup>
        </div>
      </template>

      <slot name="footer" />
    </ComboboxList>
  </Combobox>
</template>
