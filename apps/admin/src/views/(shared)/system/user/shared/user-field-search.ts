import { buildSingleFieldQuery } from '@panova/framework/lib/form'

/** 用户搜索可选的字段 */
export type UserSearchField = 'account' | 'realName' | 'phone'

/** 用户列表支持账号、真实姓名和手机号三种单字段搜索 */
const USER_SEARCH_FIELDS: readonly UserSearchField[] = ['account', 'realName', 'phone']

/**
 * 只提交当前搜索字段，并清空其余字段的旧条件
 * @param field 本次选择的搜索字段
 * @param keyword 用户输入的搜索词
 */
export function toUserFieldQuery(field: UserSearchField, keyword: string) {
  return buildSingleFieldQuery(USER_SEARCH_FIELDS, field, keyword)
}
