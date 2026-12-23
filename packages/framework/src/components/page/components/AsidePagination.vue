<script setup lang="ts">
import type { PageState } from '@panova/framework/service/types'
import type { HTMLAttributes } from 'vue'
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from '@lucide/vue'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@panova/ui/components/ui/select'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PageNumberInput from './PageNumberInput.vue'

// 侧栏列表和抽屉内列表的紧凑分页器
defineOptions({ name: 'AsidePagination' })

const props = withDefaults(defineProps<Props>(), {
  pageSizes: () => [...DEFAULT_PAGINATION.PAGE_SIZES],
  loading: false,
  align: 'between',
  class: '',
})

const emit = defineEmits<{
  /** 请求切换到指定页，value 从 1 开始 */
  (e: 'pageChange', value: number): void
  /** 请求使用新的每页条数，value 为选中的候选值 */
  (e: 'pageSizeChange', value: number): void
}>()

/** 分页条左侧和每页条数下拉前的自定义内容 */
defineSlots<{
  /** 最左侧的辅助内容，未传时不占位 */
  'before'?: (props: { pageState: PageState, loading: boolean }) => unknown
  /** 下拉框前的内容，默认显示 totalLabel 或通用总数 */
  'before-page-size'?: (props: { pageState: PageState, loading: boolean }) => unknown
}>()

interface Props {
  /** 服务端分页信息，页码从 1 开始 */
  pageState: PageState
  /** 每页条数候选 */
  pageSizes?: number[]
  /** 请求中禁用翻页动作，避免重复触发 */
  loading?: boolean
  /** 总数文案，默认「共 N 条」，抽屉列表可换成业务计数 */
  totalLabel?: string
  /** 两组控件的对齐方式：默认分居两端，end 时整组靠右 */
  align?: 'between' | 'end'
  /** 整个分页区域的额外样式类 */
  class?: HTMLAttributes['class']
}

const { t } = useI18n()

/** 空结果也保留第一页，避免页码出现 0 */
const totalPages = computed(() => Math.max(1, props.pageState.totalPages))

/** 服务端页码超出范围时，仅将显示页码限制在有效范围内 */
const currentPage = computed(() => Math.min(Math.max(1, props.pageState.pageNo), totalPages.value))

/** 当前页之前是否还有可请求的页面 */
const canPrevious = computed(() => currentPage.value > 1)

/** 当前页之后是否还有可请求的页面 */
const canNext = computed(() => currentPage.value < totalPages.value)

/** 页码输入左侧的首页、上一页和右侧的下一页、末页；narrowHidden 的按钮在侧栏过窄时隐藏 */
const navButtons = computed(() => ({
  before: [
    {
      key: 'first',
      icon: ChevronFirst,
      label: t('common.firstPage'),
      target: 1,
      disabled: !canPrevious.value,
      narrowHidden: true,
    },
    {
      key: 'previous',
      icon: ChevronLeft,
      label: t('common.previousPage'),
      target: currentPage.value - 1,
      disabled: !canPrevious.value,
      narrowHidden: false,
    },
  ],
  after: [
    {
      key: 'next',
      icon: ChevronRight,
      label: t('common.nextPage'),
      target: currentPage.value + 1,
      disabled: !canNext.value,
      narrowHidden: false,
    },
    {
      key: 'last',
      icon: ChevronLast,
      label: t('common.lastPage'),
      target: totalPages.value,
      disabled: !canNext.value,
      narrowHidden: true,
    },
  ],
}))

/** 选择器使用字符串值，对外仍发送数字页大小 */
const pageSizeModel = computed({
  get: () => String(props.pageState.pageSize),
  set: (value: string) => emit('pageSizeChange', Number(value)),
})

/**
 * 把页码限制在有效范围内，避免请求不存在的页面
 *
 * @param value 当前输入或选择的值
 */
function handlePageChange(value: number) {
  emit('pageChange', Math.min(Math.max(1, value), totalPages.value))
}
</script>

<template>
  <!-- 左侧可放辅助内容；分页控件独立分组，空间不足时换行并保持各自的对齐方式 -->
  <div :class="cn('@container row min-w-0 flex-wrap gap-x-tight gap-y-1 text-caption-muted', props.class)">
    <div v-if="$slots.before" class="mr-auto row min-w-0 flex-wrap gap-tight">
      <slot name="before" :page-state="props.pageState" :loading="props.loading" />
    </div>

    <div :class="cn('row min-w-0 flex-wrap gap-x-tight gap-y-1', props.align === 'end' ? 'ml-auto justify-end' : 'flex-auto justify-between')">
      <!-- 下拉框前默认显示总数，业务页面可用插槽替换 -->
      <div class="row min-w-0 gap-tight">
        <slot name="before-page-size" :page-state="props.pageState" :loading="props.loading">
          <span class="shrink-0">{{ props.totalLabel ?? t('common.total', { total: props.pageState.total }) }}</span>
        </slot>
        <Select v-model="pageSizeModel">
          <SelectTrigger
            size="sm"
            class="w-10 gap-0 border-0 bg-transparent px-1 py-0 text-xs hover:bg-accent focus:ring-0 data-[size=sm]:h-control-tight dark:bg-transparent dark:hover:bg-accent [&_svg]:size-3"
          >
            <SelectValue :placeholder="pageSizeModel">
              {{ pageSizeModel }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent class="min-w-12">
            <SelectGroup class="option-list">
              <SelectItem
                v-for="size in props.pageSizes"
                :key="size"
                :value="String(size)"
                class="select-option-state"
              >
                {{ size }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <!-- 侧栏过窄时收起首页和末页，用页码输入代替 -->
      <div :class="cn('row gap-1', props.align === 'between' && 'ml-auto')">
        <ActionIconButton
          v-for="button in navButtons.before"
          :key="button.key"
          :label="button.label"
          :class="button.narrowHidden && '@max-[12rem]:hidden'"
          :disabled="button.disabled || props.loading"
          @click="handlePageChange(button.target)"
        >
          <component :is="button.icon" aria-hidden="true" />
        </ActionIconButton>
        <PageNumberInput
          class="h-control-tight px-1.5"
          size="xs"
          :page="currentPage"
          :page-count="totalPages"
          :disabled="props.loading"
          @change="handlePageChange"
        />
        <ActionIconButton
          v-for="button in navButtons.after"
          :key="button.key"
          :label="button.label"
          :class="button.narrowHidden && '@max-[12rem]:hidden'"
          :disabled="button.disabled || props.loading"
          @click="handlePageChange(button.target)"
        >
          <component :is="button.icon" aria-hidden="true" />
        </ActionIconButton>
      </div>
    </div>
  </div>
</template>
