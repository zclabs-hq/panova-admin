<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  Command,
  CommandInput,
  CommandList,
} from '@panova/ui/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, onMounted, ref } from 'vue'
import { ClearTrigger } from '../clearable'

// 带搜索框的下拉选择面板
defineOptions({ name: 'PopoverCommand' })

const props = withDefaults(defineProps<{
  /** 搜索框的占位文字 */
  searchPlaceholder?: string
  /** trigger 外层的额外样式类，布局类应传到这里 */
  class?: HTMLAttributes['class']
  /** 下拉面板的额外样式类，通常用来控制宽度 */
  contentClass?: HTMLAttributes['class']
  /** 下拉面板相对按钮的对齐方式，默认左对齐 */
  align?: 'start' | 'center' | 'end'
  /** 挂载后立即打开，供空规则立刻选择字段 */
  openOnMount?: boolean
}>(), {
  align: 'start',
  openOnMount: false,
})

const emit = defineEmits<{
  /** 搜索文字变化时通知调用处过滤列表 */
  search: [keyword: string]
}>()

/** 触发按钮和选项列表由调用方渲染 */
defineSlots<{
  /** 打开面板的按钮，接收面板当前的打开状态 */
  trigger?: (props: { open: boolean }) => unknown
  /** 面板里的选项，接收选中后关闭面板并清空搜索词的 `close` */
  default?: (props: { close: () => void }) => unknown
}>()

/** 选择面板的打开状态，选中后可主动关闭 */
const { state: open, setTrue: openPopover, setFalse: closePopover } = useBoolean()

/** 当前搜索词，用于清除按钮和调用方过滤 */
const keyword = ref('')

/** 重置搜索时递增的挂载键，用于重新挂载 Command 并清空 reka-ui 内部搜索状态 */
const commandKey = ref(0)

onMounted(() => {
  if (props.openOnMount) {
    openPopover()
  }
})

/** 搜索框有内容时展示搜索词清除按钮 */
const showSearchClear = computed(() => keyword.value.length > 0)

/**
 * 搜索文字变化时通知调用处
 *
 * @param value 搜索框里的文字
 */
function handleKeywordChange(value: string | number) {
  keyword.value = String(value)
  emit('search', keyword.value)
}

/** 清空搜索文字并恢复完整列表：换 key 重挂载 Command，连带清掉其内部搜索态 */
function resetKeyword() {
  keyword.value = ''
  commandKey.value += 1
  emit('search', '')
}

/** 关闭面板并清空搜索文字，避免下次打开还显示上次结果；也供选项选中后主动关闭 */
function closeAndReset() {
  closePopover()
  resetKeyword()
}

/**
 * 同步面板的打开状态
 *
 * @param value 面板是否要打开
 */
function handleOpenChange(value: boolean) {
  if (value) {
    openPopover()
    return
  }
  closeAndReset()
}
</script>

<template>
  <Popover :open="open" @update:open="handleOpenChange">
    <!-- 外层应用调用方传入的布局类，触发按钮撑满外层宽度 -->
    <div :class="cn('relative min-w-0 [&>[data-slot=button]]:w-full', props.class)">
      <PopoverTrigger as-child>
        <slot name="trigger" :open="open" />
      </PopoverTrigger>
    </div>
    <PopoverContent :class="cn('p-0', props.contentClass)" :align="props.align">
      <!-- 鼠标悬停与键盘上下共用同一个高亮项，避免悬停项和首项同时高亮 -->
      <Command
        :key="commandKey"
        highlight-on-hover
        class="command-input-compact"
      >
        <!-- 搜索框：有内容时右侧浮现清除按钮，清空后恢复完整列表 -->
        <div class="group relative">
          <CommandInput
            :model-value="keyword"
            :placeholder="props.searchPlaceholder"
            :class="showSearchClear && 'pr-control'"
            @update:model-value="handleKeywordChange"
          />
          <ClearTrigger
            v-if="showSearchClear"
            @clear="resetKeyword"
          />
        </div>
        <CommandList class="h-auto max-h-64">
          <div class="option-list p-1">
            <slot :close="closeAndReset" />
          </div>
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>
</template>
