import type { WorkspaceType } from '@panova/framework/enums'
import type { DashboardWidgetDefinition, DashboardWidgetSpan } from '@panova/framework/plugin'
import type { DashboardLayoutResult, DashboardLayoutSaveParams, DashboardWidgetLayout } from '@panova/framework/service/api'

/** 工作台 12 栏网格总列数 */
const DASHBOARD_GRID_COLUMNS = 12

/** 12 栏宽度档位对应的响应式 Tailwind 列跨度类 */
export const DASHBOARD_SPAN_CLASSES: Readonly<Record<DashboardWidgetSpan, string>> = Object.freeze({
  3: 'col-span-12 @3xl/workbench:col-span-6 @5xl/workbench:col-span-3',
  4: 'col-span-12 @5xl/workbench:col-span-4',
  6: 'col-span-12 @3xl/workbench:col-span-6',
  8: 'col-span-12 @5xl/workbench:col-span-8',
  12: 'col-span-12',
})

/** 工作台生效的单张卡片运行态记录 */
export interface DashboardLayoutEntry {
  /** 卡片唯一标识 */
  widgetKey: string
  /** 是否在工作台显示 */
  visible: boolean
  /** 当前 12 栏宽度档位 */
  span: DashboardWidgetSpan
  /** 对应的卡片扩展定义 */
  definition: DashboardWidgetDefinition
}

/**
 * 读取卡片声明并按升序去重后的合法宽度档位，缺失时回退为默认宽度
 *
 * @param definition 卡片定义
 * @returns 升序排列的合法宽度档位数组
 */
export function getSortedAllowedSpans(definition: DashboardWidgetDefinition): DashboardWidgetSpan[] {
  const unique = new Set<DashboardWidgetSpan>(
    definition.allowedSpans.length > 0
      ? definition.allowedSpans
      : [definition.defaultSpan],
  )

  unique.add(definition.defaultSpan)
  return [...unique].toSorted((left, right) => left - right)
}

/**
 * 检查宽度是否可用，不在允许范围时返回卡片默认宽度
 *
 * @param candidate 期望宽度档位
 * @param definition 卡片定义
 * @returns 合法的宽度档位
 */
export function clampWidgetSpan(
  candidate: number | undefined,
  definition: DashboardWidgetDefinition,
): DashboardWidgetSpan {
  const matched = getSortedAllowedSpans(definition).find(span => span === candidate)

  return matched ?? definition.defaultSpan
}

/**
 * 在卡片允许的宽度档位间放大或缩小一档
 *
 * @param current 当前宽度档位
 * @param definition 卡片定义
 * @param direction 调整方向：shrink 缩小一档，expand 放大一档
 * @returns 调整后的宽度档位
 */
export function stepWidgetSpan(
  current: DashboardWidgetSpan,
  definition: DashboardWidgetDefinition,
  direction: 'shrink' | 'expand',
): DashboardWidgetSpan {
  const allowed = getSortedAllowedSpans(definition)

  const index = allowed.indexOf(current)

  if (index === -1)
    return definition.defaultSpan

  const nextIndex = direction === 'shrink'
    ? Math.max(0, index - 1)
    : Math.min(allowed.length - 1, index + 1)

  return allowed[nextIndex] ?? current
}

/**
 * 判断当前宽度是否还能在合法档位内缩小
 *
 * @param current 当前宽度档位
 * @param definition 卡片定义
 * @returns 存在更小档位时返回 true
 */
export function canShrinkWidgetSpan(
  current: DashboardWidgetSpan,
  definition: DashboardWidgetDefinition,
): boolean {
  const allowed = getSortedAllowedSpans(definition)

  return allowed.indexOf(current) > 0
}

/**
 * 判断当前宽度是否还能在合法档位内放大
 *
 * @param current 当前宽度档位
 * @param definition 卡片定义
 * @returns 存在更大档位时返回 true
 */
export function canExpandWidgetSpan(
  current: DashboardWidgetSpan,
  definition: DashboardWidgetDefinition,
): boolean {
  const allowed = getSortedAllowedSpans(definition)

  const index = allowed.indexOf(current)

  return index >= 0 && index < allowed.length - 1
}

/**
 * 按可见卡片顺序与 12 栏分行生成默认布局；默认整行的卡片遇到当前行尚有余宽且允许该宽度时自动使用余宽
 *
 * @param definitions 已按默认顺序排好的卡片定义列表
 * @returns 默认布局卡片列表
 */
function createDefaultDashboardEntries(
  definitions: readonly DashboardWidgetDefinition[],
): DashboardLayoutEntry[] {
  let rowSpan = 0

  return definitions.map((definition) => {
    const visible = definition.defaultVisible ?? true

    let span = definition.defaultSpan

    if (visible) {
      if (span === DASHBOARD_GRID_COLUMNS && rowSpan > 0)
        span = clampWidgetSpan(DASHBOARD_GRID_COLUMNS - rowSpan, definition)
      rowSpan = rowSpan + span > DASHBOARD_GRID_COLUMNS
        ? span % DASHBOARD_GRID_COLUMNS
        : (rowSpan + span) % DASHBOARD_GRID_COLUMNS
    }

    return {
      widgetKey: definition.key,
      visible,
      span,
      definition,
    }
  })
}

/**
 * 按当前可用卡片定义与用户已保存布局，合并生成工作台卡片序列
 *
 * @param definitions 已通过工作区与权限过滤的卡片定义列表
 * @param savedLayout 后端读取的个人布局结果
 * @returns 有序的生效卡片列表
 */
export function mergeDashboardLayoutEntries(
  definitions: readonly DashboardWidgetDefinition[],
  savedLayout: Nullable<DashboardLayoutResult> | undefined,
): DashboardLayoutEntry[] {
  // 1. 先按卡片默认顺序排序
  const eligible = definitions.toSorted((left, right) => (left.order ?? 0) - (right.order ?? 0))

  // 2. 用户尚未保存过自定义布局时，按默认顺序与通用单卡行宽规则生成默认排列
  if (!savedLayout?.customized)
    return createDefaultDashboardEntries(eligible)

  // 3. 优先沿用已保存布局中的顺序、显隐与合法宽度，再把新增卡片补到末尾
  const byKey = new Map<string, DashboardWidgetDefinition>(
    eligible.map(definition => [definition.key, definition]),
  )

  const seen = new Set<string>()

  const merged: DashboardLayoutEntry[] = []

  for (const saved of savedLayout.widgets) {
    const definition = byKey.get(saved.widgetKey)

    if (!definition || seen.has(saved.widgetKey))
      continue
    seen.add(saved.widgetKey)
    merged.push({
      widgetKey: definition.key,
      visible: saved.visible,
      span: clampWidgetSpan(saved.span, definition),
      definition,
    })
  }

  // 新安装插件或新增核心卡片未出现在旧布局中时，自动追加在末尾
  for (const definition of eligible) {
    if (seen.has(definition.key))
      continue
    merged.push({
      widgetKey: definition.key,
      visible: definition.defaultVisible ?? true,
      span: definition.defaultSpan,
      definition,
    })
  }

  return merged
}

/**
 * 按拖拽结果重排草稿，未参与排序的卡片保留在末尾
 *
 * @param currentEntries 当前完整草稿列表
 * @param orderedEntries 拖拽后的卡片列表
 * @returns 重排后的完整草稿列表
 */
export function reorderDashboardEntries(
  currentEntries: readonly DashboardLayoutEntry[],
  orderedEntries: readonly DashboardLayoutEntry[],
): DashboardLayoutEntry[] {
  const orderedKeys = new Set(orderedEntries.map(entry => entry.widgetKey))

  const remainingEntries = currentEntries.filter(entry => !orderedKeys.has(entry.widgetKey))

  return [
    ...orderedEntries,
    ...remainingEntries,
  ]
}

/**
 * 将布局草稿转成保存参数，并保留暂时不可用卡片的旧配置
 *
 * @param workspaceType 工作区类型编码
 * @param entries 当前完整卡片列表
 * @param version 当前布局版本号，首次创建时为 null
 * @param savedWidgets 后端此前保存的卡片布局列表，用于保留暂时不可用的卡片记录
 * @returns 布局保存接口参数
 */
export function toDashboardLayoutSaveParams(
  workspaceType: WorkspaceType,
  entries: readonly DashboardLayoutEntry[],
  version: Nullable<number>,
  savedWidgets: readonly DashboardWidgetLayout[] = [],
): DashboardLayoutSaveParams {
  // 1. 保留因权限或插件停用而暂时不可用的旧配置，每张卡片只保留一份
  const activeKeys = new Set(entries.map(entry => entry.widgetKey))

  const preserved: DashboardWidgetLayout[] = []

  const seenPreserved = new Set<string>()

  for (const saved of savedWidgets) {
    if (activeKeys.has(saved.widgetKey) || seenPreserved.has(saved.widgetKey))
      continue
    seenPreserved.add(saved.widgetKey)
    preserved.push({
      widgetKey: saved.widgetKey,
      visible: saved.visible,
      span: saved.span,
    })
  }

  // 2. 按草稿顺序保存当前卡片，再附上暂时不可见的卡片
  const widgets: DashboardWidgetLayout[] = [
    ...entries.map(entry => ({
      widgetKey: entry.widgetKey,
      visible: entry.visible,
      span: entry.span,
    })),
    ...preserved,
  ]

  return {
    workspaceType,
    widgets,
    version,
  }
}
