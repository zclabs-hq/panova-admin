<script setup lang="ts" generic="TValue">
import type { SectionPickerGroup, SectionPickerOption } from '../types'
import { ChevronDown } from '@lucide/vue'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { Button } from '@panova/ui/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'

// 窄屏的分区导航：一行按钮显示当前位置，点开后按分组列出全部分区，浮在内容上方，选完即关闭
defineOptions({ name: 'SectionPicker', inheritAttrs: false })

const props = defineProps<{
  /** 分组及其中的选项，分组之间用细线隔开 */
  groups: SectionPickerGroup<TValue>[]
  /** 按钮上当前位置的名称 */
  current: string
  /** 按钮上当前位置所属的上级名称，以弱化文字显示在前面 */
  parent?: string
  /** 浮层导航的读屏名称 */
  navLabel?: string
}>()

const emit = defineEmits<{
  /** 用户选择的选项值 */
  select: [value: TValue]
}>()

/** 按钮与选项上的附加内容 */
defineSlots<{
  /** 按钮上名称之后的提示，如待处理的圆点 */
  'trigger-suffix'?: () => unknown
  /** 选项右侧的附加信息，如计数 */
  'option-suffix'?: (props: { option: SectionPickerOption<TValue> }) => unknown
}>()

/** 浮层是否打开 */
const { state: pickerOpen, setValue: setPickerOpen, setFalse: closePicker } = useBoolean()

/**
 * 选择一个分区并关闭浮层
 *
 * @param option 选中的选项
 */
function selectOption(option: SectionPickerOption<TValue>) {
  emit('select', option.value)
  closePicker()
}
</script>

<template>
  <Popover :open="pickerOpen" @update:open="setPickerOpen">
    <PopoverTrigger as-child>
      <Button variant="outline" size="sm" class="w-full justify-between gap-tight font-normal" v-bind="$attrs">
        <span class="row min-w-0 gap-tight">
          <span class="truncate">
            <span v-if="props.parent" class="text-muted-foreground">{{ props.parent }} / </span>{{ props.current }}
          </span>
          <slot name="trigger-suffix" />
        </span>
        <ChevronDown
          class="size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none"
          :class="pickerOpen && 'rotate-180'"
          aria-hidden="true"
        />
      </Button>
    </PopoverTrigger>
    <PopoverContent
      align="start"
      class="max-h-(--reka-popover-content-available-height) w-(--reka-popover-trigger-width) overflow-y-auto p-1"
    >
      <nav :aria-label="props.navLabel" class="col gap-1">
        <div
          v-for="(group, index) in props.groups"
          :key="group.key"
          :class="cn('option-list', index > 0 && 'border-t divider-soft pt-1')"
        >
          <p v-if="group.title" class="px-tight py-0.5 text-caption-muted">
            {{ group.title }}
          </p>
          <PlainButton
            v-for="option in group.options"
            :key="option.key"
            :class="cn('option-row h-control w-full interactive-muted text-left', option.current && 'option-row-selected')"
            :aria-current="option.current ? (option.currentKind ?? 'page') : undefined"
            @click="selectOption(option)"
          >
            <span class="flex-1 truncate">{{ option.label }}</span>
            <slot name="option-suffix" :option="option" />
          </PlainButton>
        </div>
      </nav>
    </PopoverContent>
  </Popover>
</template>
