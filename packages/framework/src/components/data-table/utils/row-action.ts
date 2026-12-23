import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { DataTableRowAction } from '../types'
import { Power, PowerOff } from '@lucide/vue'
import { COMMON_STATUS, isEnabled } from '@panova/framework/enums'

/**
 * 过滤掉当前行不可见的操作项
 *
 * @param actions 行操作配置列表
 * @param row 当前行数据，供 hidden 回调判断
 * @returns 当前行可见的操作项
 */
export function getVisibleRowActions<TRow>(
  actions: DataTableRowAction<TRow>[],
  row: TRow,
) {
  return actions.filter(action => !action.hidden?.(row))
}

/**
 * 操作的显示名称；只配了 `tip` 的图标操作用 `tip`
 *
 * @param action 行操作配置
 * @returns 菜单项文案、按钮的读屏名称和确认按钮文案
 */
export function getRowActionTitle<TRow>(action: DataTableRowAction<TRow>) {
  return action.label ?? action.tip
}

/** 操作在当前行的禁用状态 */
export interface RowActionDisabledState {
  /** 是否禁用；`disabled` 回调返回原因文案也算禁用 */
  disabled: boolean
  /** 禁用原因，只有 `disabled` 回调返回非空文案时才有 */
  reason?: string
  /** 只置灰、不说明原因的禁用用原生 disabled；带原因的禁用只置灰，仍能悬停显示原因 */
  nativeDisabled: boolean
}

/**
 * 解析操作在当前行的禁用状态，未配置 `disabled` 回调时可用
 *
 * @param action 行操作配置
 * @param row 当前行数据，供 `disabled` 回调判断
 * @returns 是否禁用、禁用原因和是否使用原生 disabled
 */
export function getRowActionDisabledState<TRow>(
  action: DataTableRowAction<TRow>,
  row: TRow,
): RowActionDisabledState {
  const result = action.disabled?.(row)

  const reason = typeof result === 'string' && result
    ? result
    : undefined

  const disabled = Boolean(result)

  return { disabled, reason, nativeDisabled: disabled && reason === undefined }
}

/** {@link createStatusToggleActions} 的入参 */
export interface StatusToggleActionsOptions<TRow> {
  /** i18n 翻译函数 */
  t: I18nFn
  /** 打开状态切换确认，next 为目标状态 */
  onChange: (row: TRow, next: CommonStatus) => void
  /** 无切换权限时隐藏启用 / 停用两项；不传表示不加权限门 */
  hidden?: (row: TRow) => boolean
  /** 额外禁用条件（如内置 admin 锁定）：仍展示但置灰，返回文案时悬停显示原因 */
  disabled?: (row: TRow) => boolean | string
}

/**
 * 生成互斥的启用、停用行操作，按当前状态显示相应图标与提示
 *
 * @param options i18n、切换回调、权限门与额外禁用条件
 * @returns 启用、停用两个互斥的行操作
 */
export function createStatusToggleActions<TRow extends { status: CommonStatus }>(
  options: StatusToggleActionsOptions<TRow>,
): DataTableRowAction<TRow>[] {
  const { t, onChange, hidden, disabled } = options

  return [
    {
      key: 'enable',
      tip: t('common.enabled'),
      icon: Power,
      hidden: row => (hidden?.(row) ?? false) || isEnabled(row.status),
      disabled,
      onClick: row => onChange(row, COMMON_STATUS.ENABLED),
    },
    {
      key: 'disable',
      tip: t('common.disabled'),
      icon: PowerOff,
      hidden: row => (hidden?.(row) ?? false) || !isEnabled(row.status),
      disabled,
      onClick: row => onChange(row, COMMON_STATUS.DISABLED),
    },
  ]
}
