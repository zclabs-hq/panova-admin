<script setup lang="ts" generic="TValue extends string | number">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { HTMLAttributes } from 'vue'
import { Check, X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Input } from '@panova/ui/components/ui/input'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toFiniteNumber } from '@panova/utils/value'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 数据表格行内编辑
defineOptions({ name: 'DataTableInlineEdit' })

const props = withDefaults(defineProps<Props>(), {
  type: 'text',
  options: () => [],
  disabled: false,
  showActions: false,
})

const emit = defineEmits<{
  /** 草稿通过校验后提交新值 */
  (e: 'commit', value: TValue): void
  /** 放弃本次编辑并恢复预览 */
  (e: 'cancel'): void
}>()

/** 单元格的编辑预览内容由调用方提供 */
defineSlots<{
  /** 未编辑时的默认预览内容 */
  default?: () => unknown
  /** 按当前值自定义预览内容 */
  preview?: (props: { value: TValue }) => unknown
}>()

/** 当前展示和编辑的值，由父组件通过 v-model 提供 */
const model = defineModel<TValue>({ required: true })

interface Props {
  /** 编辑器类型 */
  type?: 'text' | 'number' | 'select'
  /** 下拉选择类型的可选项 */
  options?: SelectOption<TValue>[]
  /** 提交前校验函数，返回字符串时展示为错误文案 */
  validate?: (value: TValue) => Nullish<string>
  /** 是否禁用进入编辑态 */
  disabled?: boolean
  /** 是否显示确认和取消按钮；不显示时，输入框失去焦点或下拉选中后自动提交 */
  showActions?: boolean
  /** 根节点的 CSS 类名 */
  class?: HTMLAttributes['class']
  /** 预览按钮的 CSS 类名 */
  previewClass?: HTMLAttributes['class']
  /** 编辑输入框的辅助无障碍名称 */
  ariaLabel?: string
}

const { t } = useI18n()

/** 预览与编辑状态的切换操作 */
const { state: editing, setTrue: openEditor, setFalse: closeEditor } = useBoolean()

/** 编辑中的本地值草稿 */
const draft = ref<TValue>(model.value)

/** 当前草稿的校验错误 */
const error = ref<Nullable<string>>(null)

/** 文本和数字输入框，进入编辑后聚焦并全选 */
const inputRef = useTemplateRef<{ focus: () => void, select?: () => void }>('inputRef')

/** 下拉编辑器的外层，进入编辑后聚焦其中的选择按钮 */
const selectRef = useTemplateRef<HTMLElement>('selectRef')

/** 输入组件实际使用的原生类型 */
const inputType = computed(() => (props.type === 'number'
  ? 'number'
  : 'text'))

/** 外部值变化时同步草稿，编辑态保持本地输入不变 */
watch(model, (value) => {
  if (!editing.value) {
    draft.value = value
  }
})

/** 进入编辑态后聚焦输入框，让单元格编辑像表单一样直接可输入 */
async function handleStartEdit() {
  if (props.disabled) {
    return
  }

  draft.value = model.value
  error.value = null
  openEditor()
  await nextTick()
  if (props.type === 'select') {
    selectRef.value?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
    return
  }
  inputRef.value?.focus()
  inputRef.value?.select?.()
}

/**
 * 数字输入框返回字符串，提交前转为有限数字；NaN 和无穷大按无效输入处理
 * 返回 null 表示当前草稿不是合法数字，提交被拦截
 *
 * @returns 可以提交的值；数字不合法时返回 null
 */
function parseDraftValue(): Nullable<TValue> {
  if (props.type !== 'number') {
    return draft.value
  }

  // 空串会被 Number() 转成 0，先行排除
  if (typeof draft.value === 'string' && draft.value.trim() === '') {
    return null
  }

  const parsed = toFiniteNumber(draft.value)

  if (parsed === null) {
    return null
  }

  // eslint-disable-next-line panova-source/no-type-assertion -- 数字编辑器只用于数字列，但 TValue 由调用方决定，泛型表达不了「type 为 number 时 TValue 是数字」这层对应
  return parsed as TValue
}

/** 提交草稿值并触发更新事件 */
function handleCommit() {
  // 1. 解析草稿并执行数值与业务自定义校验，未通过时保留编辑态显示错误
  const value = parseDraftValue()

  if (value === null) {
    error.value = t('dataTable.invalidNumber')
    return
  }

  const message = props.validate?.(value)

  if (message) {
    error.value = message
    return
  }

  // 2. 校验通过后关闭编辑器，值发生变化时同步并通知外部提交
  closeEditor()
  error.value = null
  if (value !== model.value) {
    model.value = value
    emit('commit', value)
  }
}

/** 放弃草稿并恢复预览态 */
function handleCancel() {
  draft.value = model.value
  error.value = null
  closeEditor()
  emit('cancel')
}

/**
 * 下拉选中后写入草稿；不显示确认按钮时直接提交
 *
 * @param value 选中的值，清空时为空值
 */
function handleSelect(value: Nullable<TValue | ''>) {
  if (value === null || value === '') {
    return
  }
  draft.value = value
  if (!props.showActions) {
    handleCommit()
  }
}

/**
 * 处理 Enter 提交和 Escape 取消
 *
 * @param event 输入框的键盘事件
 */
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    handleCommit()
  }
  else if (event.key === 'Escape') {
    event.preventDefault()
    handleCancel()
  }
}
</script>

<template>
  <!-- 单元格行内编辑：默认显示预览，点击后切换为输入框 -->
  <div :class="cn('col w-full gap-1', props.class)">
    <!-- 预览态：点击进入编辑 -->
    <PlainButton
      v-if="!editing"
      :disabled="props.disabled"
      :class="cn(
        'row-inline min-h-control-tight w-full rounded px-1 text-left',
        !props.disabled && 'hover:bg-accent focus-visible:bg-accent focus-visible:outline-none',
        props.disabled && 'cursor-not-allowed opacity-60',
        props.previewClass,
      )"
      @click="handleStartEdit"
    >
      <slot name="preview" :value="model">
        <slot>{{ model }}</slot>
      </slot>
    </PlainButton>
    <!-- 编辑态：文本/数字/下拉输入，配确认和取消 -->
    <template v-else>
      <div class="row gap-1">
        <div
          v-if="props.type === 'select'"
          ref="selectRef"
          class="min-w-0 flex-1"
          @keydown.esc.prevent="handleCancel"
        >
          <!-- eslint-disable panova-source/no-type-assertion -- 模板里 draft 的类型是 UnwrapRef<TValue>，泛型未确定时 TS 不会化简成 TValue，OptionSelect 因此推断不出单选 -->
          <OptionSelect
            :model-value="draft as TValue"
            :multiple="false"
            :options="props.options"
            search-mode="none"
            size="xs"
            @update:model-value="handleSelect"
          />
          <!-- eslint-enable panova-source/no-type-assertion -->
        </div>

        <Input
          v-else
          ref="inputRef"
          v-model="draft"
          :type="inputType"
          :aria-label="props.ariaLabel ?? t('common.edit')"
          class="h-control-tight flex-1"
          @blur="props.showActions ? undefined : handleCommit()"
          @keydown="handleKeydown"
        />

        <template v-if="props.showActions">
          <ActionIconButton
            :label="t('common.confirm')"
            :tooltip="false"
            @mousedown.prevent
            @click="handleCommit"
          >
            <Check aria-hidden="true" />
          </ActionIconButton>
          <ActionIconButton
            :label="t('common.cancel')"
            :tooltip="false"
            @mousedown.prevent
            @click="handleCancel"
          >
            <X aria-hidden="true" />
          </ActionIconButton>
        </template>
      </div>

      <p v-if="error" class="text-xs text-destructive">
        {{ error }}
      </p>
    </template>
  </div>
</template>
