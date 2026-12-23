import { buildSingleFieldQuery } from '@panova/framework/lib/form'

/** 租户成员搜索可选的字段 */
export type TenantUserSearchField = 'account' | 'nickname' | 'realName' | 'phone'

/** 成员搜索允许切换的字段及其固定顺序 */
const TENANT_USER_SEARCH_FIELDS: readonly TenantUserSearchField[] = [
  'account',
  'nickname',
  'realName',
  'phone',
]

/**
 * 成员搜索一次只查账号、昵称、姓名或手机号中的一个，切字段时把上一个条件清掉
 *
 * @param field 本次生效的搜索字段
 * @param keyword 搜索关键字
 * @returns 只有当前字段带值、其余字段为空串的查询对象
 */
export function toTenantUserFieldQuery(field: TenantUserSearchField, keyword: string) {
  return buildSingleFieldQuery(TENANT_USER_SEARCH_FIELDS, field, keyword)
}
