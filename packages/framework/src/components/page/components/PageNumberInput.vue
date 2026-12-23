<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@panova/ui/components/ui/input-group'
import { cn } from '@panova/ui/lib/cn'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

// 表格分页和侧栏分页共用的页码块，平时显示「当前页 / 总页数」，点击后可直接输入页码
defineOptions({ name: 'PageNumberInput' })

/** 当前页和总页数由分页器传入，输入框只在确认时请求翻页 */
const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  size: 'sm',
  class: '',
})

const emit = defineEmits<{
  /** 请求跳到指定页，value 从 1 开始且已限制在有效范围内 */
  (e: 'change', value: number): void
}>()

interface Props {
  /** 当前页码，从 1 开始 */
  page: number
  /** 总页数，至少为 1 */
  pageCount: number
  /** 请求中禁止输入，避免叠加翻页请求 */
  disabled?: boolean
  /** 字号：表格分页用 sm，侧栏分页用 xs */
  size?: 'sm' | 'xs'
  /** 页码块额外样式，用于调整高度和内边距 */
  class?: HTMLAttributes['class']
}

/**
 * 各字号对应的类名：text 给页码块和总页数，input 给输入框
 * components.css 把输入框固定为 text-sm 且不在 layer 内，输入框的字号要加 `!` 才能覆盖
 */
const SIZE_CLASS: Readonly<Record<'sm' | 'xs', { text: string, input: string }>> = Object.freeze({
  sm: { text: 'text-sm', input: 'text-sm!' },
  xs: { text: 'text-xs', input: 'text-xs!' },
})

const { t } = useI18n()

/** 正在输入的页码；为 null 时直接显示当前页 */
const draft = ref<Nullable<string>>(null)

/** 输入框宽度刚好容纳总页数的位数，页码块不随当前页位数变化而跳动 */
const inputWidth = computed(() => `${String(Math.max(1, props.pageCount)).length}ch`)

/** 编辑中显示草稿，否则跟随当前页 */
const inputValue = computed({
  get: () => draft.value ?? String(props.page),
  set: (value: string | number) => {
    draft.value = String(value)
  },
})

/**
 * 确认输入：非正整数恢复当前页；超出范围时限制在第一页或最后一页，与当前页相同时不请求
 */
function commitDraft() {
  if (draft.value == null) {
    return
  }

  const raw = draft.value.trim()

  // 先清空草稿，跳页成功前输入框回到当前页，避免显示一个尚未生效的页码
  draft.value = null
  if (!/^\d+$/.test(raw)) {
    return
  }

  const target = Math.min(Math.max(1, Number(raw)), Math.max(1, props.pageCount))

  if (target !== props.page) {
    emit('change', target)
  }
}

/**
 * 点击页码块的内边距等空白处时也聚焦输入框，与点击输入框本身的效果一致
 *
 * @param event 点击事件
 */
function handleGroupClick(event: MouseEvent) {
  if (!(event.currentTarget instanceof HTMLElement) || event.target instanceof HTMLInputElement) {
    return
  }
  event.currentTarget.querySelector('input')?.focus()
}

/**
 * 聚焦时全选，直接输入就能覆盖原页码
 *
 * @param event 聚焦事件
 */
function handleFocus(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) {
    event.target.select()
  }
}

/**
 * 回车通过失焦确认，移动端顺带收起键盘；Esc 放弃输入
 *
 * @param event 键盘事件
 */
function handleKeydown(event: KeyboardEvent) {
  if (!(event.target instanceof HTMLInputElement) || event.isComposing) {
    return
  }
  if (event.key === 'Enter') {
    event.target.blur()
  }
  else if (event.key === 'Escape') {
    draft.value = null
    event.target.blur()
  }
}
</script>

<template>
  <!-- 页码块：平时是浅底色的「当前页 / 总页数」，文字统一用次要色；悬停出现描边，聚焦后整块变成输入态；点击任意位置都会聚焦输入框 -->
  <InputGroup
    :class="cn(
      'w-auto shrink-0 cursor-text gap-1 border-0 bg-muted text-muted-foreground transition-[color,background-color,box-shadow] dark:bg-muted',
      'focus-within:bg-background focus-within:text-foreground focus-within:ring-[2px] focus-within:ring-ring/50 hover:not-focus-within:ring-1 hover:not-focus-within:ring-input dark:focus-within:bg-background',
      'has-[>[data-align=inline-end]]:[&>input]:pr-0',
      SIZE_CLASS[props.size].text,
      props.class,
    )"
    @click="handleGroupClick"
  >
    <InputGroupInput
      v-model="inputValue"
      type="text"
      inputmode="numeric"
      enterkeyhint="go"
      autocomplete="off"
      :aria-label="t('common.pageNumber')"
      :disabled="props.disabled"
      :style="{ '--page-number-width': inputWidth }"
      :class="cn('h-full w-(--page-number-width) flex-none p-0 text-right', SIZE_CLASS[props.size].input)"
      @focus="handleFocus"
      @blur="commitDraft"
      @keydown="handleKeydown"
    />
    <InputGroupAddon align="inline-end" :class="cn('gap-0 p-0 font-normal text-current', SIZE_CLASS[props.size].text)">
      / {{ props.pageCount }}
    </InputGroupAddon>
  </InputGroup>
</template>
