/**
 * 将后端逗号分隔的 permission 拆成权限码数组
 *
 * @param permission 逗号分隔的权限码串，空值按空数组处理
 * @returns 去除空白项后的权限码列表
 */
export function parsePermissionEntries(permission?: Nullable<string>): string[] {
  if (!permission?.trim()) {
    return []
  }
  return permission.split(',').map(code => code.trim()).filter(Boolean)
}

/**
 * 将权限码列表序列化为后端逗号分隔串
 *
 * @param entries 权限码列表，空白项会被剔除
 * @returns 逗号分隔的权限码串
 */
export function serializePermissionEntries(entries: string[]): string {
  return entries.map(code => code.trim()).filter(Boolean).join(',')
}

/**
 * 校验是否至少包含一条有效权限码
 *
 * @param entries 权限码列表
 * @returns 存在非空白权限码时为 true
 */
export function hasValidPermissionEntries(entries: string[]): boolean {
  return serializePermissionEntries(entries).length > 0
}
