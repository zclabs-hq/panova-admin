<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CircleExclamationPoint, CircleQuestionMark } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { Label } from '@panova/ui/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { cn } from '@panova/ui/lib/cn'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 表单单项外壳：管字段标题、必填星号、错误提示和辅助说明
defineOptions({ name: 'FormField' })

const props = withDefaults(defineProps<Props>(), {
  label: '',
  required: false,
  hint: '',
  errors: null,
  id: '',
  layout: 'vertical',
  fill: false,
  inlineHint: true,
})

/** 控件区放真实控件，标题右侧可放补充操作 */
defineSlots<{
  /** 字段控件，接收需要绑定到真实控件上的 `control`（id 与 aria-* 属性） */
  'default'?: (props: { control: typeof control.value }) => unknown
  /** 标题右侧的补充操作，例如说明链接或开关 */
  'after-label'?: () => unknown
}>()

type FormFieldLayout = 'vertical' | 'horizontal'

interface Props {
  /** 字段标识，用来关联标题和输入框 */
  id?: string
  /** 字段标题；不传时不显示标题，控件需要自带可读名称 */
  label?: string
  /** 字段布局方式 */
  layout?: FormFieldLayout
  /** 必填星号显示状态 */
  required?: boolean
  /** 错误信息，数组只展示第一条 */
  errors?: Nullish<string | string[]>
  /** 辅助描述文字 */
  hint?: string
  /** 说明默认放在标题旁；传 false 时放在控件下方 */
  inlineHint?: boolean
  /** 整个字段的额外样式类，可用来控制宽度 */
  class?: HTMLAttributes['class']
  /** 在纵向排列的父容器中占满剩余高度，控件本身也需要撑满，例如正文编辑器 */
  fill?: boolean
}

const { t } = useI18n()

/** 移动端将标题旁的说明收进可点击提示 */
const { isMobile } = useViewport()

/** 没有显式 id 时生成标题与控件共用的稳定标识 */
const generatedId = useId()

/** 真实控件和标题使用同一个字段标识 */
const controlId = computed(() => props.id || `field-${generatedId}`)

/** 错误说明节点的标识，供 aria-describedby 引用 */
const errorId = computed(() => `${controlId.value}-error`)

/** 辅助说明节点的标识，供 aria-describedby 引用 */
const hintId = computed(() => `${controlId.value}-hint`)

/** 有标题时才把说明放在标题旁 */
const showLabelHint = computed(() => Boolean(props.inlineHint && props.label && props.hint))

/** 错误数组只显示首条，空值不占用错误区域 */
const firstError = computed<string>(() => {
  if (!props.errors) {
    return ''
  }
  if (typeof props.errors === 'string') {
    return props.errors
  }
  return props.errors[0] ?? ''
})

/** 显式交给真实控件；错误消失时保留仍存在的辅助说明关联 */
const control = computed(() => ({
  'id': controlId.value,
  'aria-label': props.label === ''
    ? undefined
    : props.label,
  'aria-invalid': firstError.value ? true : undefined,
  'aria-describedby': firstError.value || props.hint
    ? [firstError.value && errorId.value, props.hint && hintId.value].filter(Boolean).join(' ')
    : undefined,
}))

/** 横向或纵向字段布局对应的样式类 */
const rootClass = computed(() => {
  // 布局映射保留窄屏下的单列结构
  const classMap: Record<FormFieldLayout, string> = {
    vertical: 'col gap-tight',
    horizontal: 'grid gap-tight sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-start',
  }

  return cn(classMap[props.layout], props.fill && 'min-h-0 flex-1')
})
</script>

<template>
  <div :class="cn(rootClass, props.class)">
    <div
      v-if="props.label || (props.layout === 'vertical' && $slots['after-label'])"
      :class="props.layout === 'horizontal'
        ? 'row-inline min-w-0 gap-tight sm:min-h-control'
        : showLabelHint || $slots['after-label']
          ? 'row-between min-w-0 gap-tight'
          : 'contents'"
    >
      <div v-if="props.label" class="row-inline min-w-0 shrink-0 gap-tight">
        <Label
          :for="controlId"
          :class="cn(
            'row-inline gap-0.5 text-sm leading-none font-medium',
            (showLabelHint || $slots['after-label']) && 'shrink-0',
          )"
        >
          {{ props.label }}
          <span v-if="props.required" class="text-destructive" aria-hidden="true">*</span>
        </Label>
        <Popover v-if="showLabelHint && isMobile">
          <PopoverTrigger as-child>
            <ActionIconButton
              :label="t('form.showHint', { label: props.label })"
              :tooltip="false"
              :tight="false"
              class="text-muted-foreground"
            >
              <CircleQuestionMark aria-hidden="true" />
            </ActionIconButton>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            class="w-72 max-w-viewport-base p-tight text-sm wrap-anywhere"
            :aria-label="t('form.showHint', { label: props.label })"
          >
            {{ props.hint }}
          </PopoverContent>
        </Popover>
      </div>
      <template v-if="props.layout === 'vertical'">
        <span v-if="showLabelHint" :id="hintId" class="sr-only min-w-0 flex-1 text-caption-muted wrap-anywhere md:not-sr-only">{{ props.hint }}</span>
        <slot name="after-label" />
      </template>
    </div>
    <div :class="cn('col min-w-0 gap-tight', props.fill && 'min-h-0 flex-1')">
      <div v-if="props.layout === 'horizontal' && (showLabelHint || $slots['after-label'])" class="row-between min-w-0 gap-tight">
        <span v-if="showLabelHint" :id="hintId" class="sr-only min-w-0 flex-1 text-caption-muted wrap-anywhere md:not-sr-only">{{ props.hint }}</span>
        <slot name="after-label" />
      </div>
      <!-- 多块控件共用字段内部间距，悬浮错误不参与排版；右侧有选择箭头、清除按钮或尾部附属块时自动避让 -->
      <div :class="cn('group/control relative col min-w-0 gap-tight', props.fill && 'min-h-0 flex-1')">
        <slot :control="control" />
        <!-- 悬浮错误：绝对定位不占垂直高度，出现或消失时表单不跳动 -->
        <p
          v-if="firstError"
          :id="errorId"
          role="alert"
          :class="cn(
            'pointer-events-none absolute top-1/2 right-tight z-10 row max-w-[85%] -translate-y-1/2 gap-1 rounded bg-background/85 px-1 text-xs text-destructive',
            'group-has-[[data-slot=select-trigger]]/control:right-[calc(var(--spacing-control)+var(--spacing-tight))]',
            'group-has-[[data-clear-trigger]]/control:right-[calc(var(--spacing-control)+var(--spacing-tight))]',
            'group-has-[[data-clear-trigger]]/control:group-has-[[data-slot=select-trigger]]/control:right-[calc(var(--spacing-control-prominent)+var(--spacing-tight))]',
            'group-has-[[data-align=inline-end]]/control:top-full group-has-[[data-align=inline-end]]/control:bg-background',
            'group-has-[[data-slot=textarea]]/control:top-full group-has-[[data-slot=textarea]]/control:bg-background',
          )"
        >
          <span class="truncate">{{ firstError }}</span>
          <CircleExclamationPoint class="size-3.5 shrink-0" aria-hidden="true" />
        </p>
      </div>
      <p v-if="props.hint && !showLabelHint" :id="hintId" class="text-caption-muted wrap-anywhere">
        {{ props.hint }}
      </p>
    </div>
  </div>
</template>
