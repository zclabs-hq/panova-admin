import type { FilterLayoutSpan, TableFilterFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'

/** 基础筛选字段在不同屏宽下的栅格跨度 */
const FILTER_FIELD_SPAN_CLASS = {
  1: 'sm:col-span-2 lg:col-span-1',
  2: 'sm:col-span-3 lg:col-span-2',
  3: 'sm:col-span-4 lg:col-span-3',
  4: 'sm:col-span-6 lg:col-span-4',
} satisfies Record<FilterLayoutSpan, string>

/**
 * 判断数值是否为 1–4 的栅格跨列
 * @param value 待校验的跨列数
 */
export function isLayoutSpan(value: number): value is FilterLayoutSpan {
  return Number.isInteger(value) && value >= 1 && value <= 4
}

/**
 * 生成跨列档位下拉选项
 * @param min 允许的最小跨列档位
 * @param max 允许的最大跨列档位
 */
export function layoutSpanOptions(min: FilterLayoutSpan, max: FilterLayoutSpan): SelectOption[] {
  const options: SelectOption[] = []

  for (let value = min; value <= max; value += 1) {
    options.push({
      label: String(value),
      value,
    })
  }
  return options
}

/**
 * 桌面按配置占列，中屏逐档缩放；避免低于 xl 时所有字段突然退回半行
 * @param field 当前基础筛选字段的布局配置
 */
export function basicFilterFieldSpanClass(field: TableFilterFieldResult): string {
  const span = isLayoutSpan(field.basicBarWidth)
    ? field.basicBarWidth
    : 2

  const max = isLayoutSpan(field.basicBarMaxWidth)
    ? field.basicBarMaxWidth
    : span

  return FILTER_FIELD_SPAN_CLASS[max < span
    ? max
    : span]
}
