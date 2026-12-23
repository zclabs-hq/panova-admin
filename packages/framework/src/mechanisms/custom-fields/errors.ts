import { isObject } from '@panova/utils/object'

/** 业务表单中存放自定义字段的属性名，用于识别错误路径的前缀 */
export const CUSTOM_FIELDS_FORM_NAME = 'extFields'

/**
 * 从表单校验错误映射中提取自定义字段的错误提示，按字段键索引供 CustomFieldFormSection 展示
 *
 * @param errorMap 表单校验错误映射，如 TanStack Form 的 errorMap.onDynamic，键为字段路径
 * @param fieldName 存放自定义字段的表单属性名
 * @returns 以自定义字段键为键、错误提示列表为值的映射，没有错误时为空对象
 */
export function pickCustomFieldErrors(
  errorMap: unknown,
  fieldName: string = CUSTOM_FIELDS_FORM_NAME,
): Record<string, string[]> {
  // 1. 校验错误映射结构，非对象直接返回空映射
  const result: Record<string, string[]> = {}

  if (!isObject(errorMap)) {
    return result
  }

  // 2. 按自定义字段前缀过滤并收集每项文本错误消息
  const prefix = `${fieldName}.`

  for (const [path, issues] of Object.entries(errorMap)) {
    if (!path.startsWith(prefix) || !Array.isArray(issues)) {
      continue
    }

    const messages = issues.flatMap(issue =>
      isObject(issue) && typeof issue.message === 'string'
        ? [issue.message]
        : [],
    )

    // 3. 写入去前缀的字段键错误列表
    if (messages.length > 0) {
      result[path.slice(prefix.length)] = messages
    }
  }

  return result
}
