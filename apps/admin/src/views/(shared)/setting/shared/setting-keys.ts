import type { SettingDefinitionType, SettingGroupType } from '@panova/framework/enums'

/** 系统设置文案词条的命名空间；分类、设置组和字段词条都挂在这里 */
const SETTING_META_PREFIX = 'page.system.setting.meta'

/**
 * 将设置组编码中的点号换为下划线，生成统一的词条命名空间
 *
 * @param settingKey 设置组稳定编码，如 `system.watermark`
 * @returns 词条命名空间段名，如 `system_watermark`
 */
function settingMetaSegment(settingKey: SettingDefinitionType): string {
  return settingKey.replaceAll('.', '_')
}

/**
 * 分类名称的词条 key
 *
 * @param category 分类编码
 * @returns 分类名称词条 key
 */
export function settingCategoryLabelKey(category: SettingGroupType): string {
  return `${SETTING_META_PREFIX}.category.${category}`
}

/**
 * 设置组名称的词条 key
 *
 * @param settingKey 设置组稳定编码
 * @returns 设置组名称词条 key
 */
export function settingLabelKey(settingKey: SettingDefinitionType): string {
  return `${SETTING_META_PREFIX}.group.${settingMetaSegment(settingKey)}.label`
}

/**
 * 设置组说明的词条 key
 *
 * @param settingKey 设置组稳定编码
 * @returns 设置组说明词条 key
 */
export function settingDescKey(settingKey: SettingDefinitionType): string {
  return `${SETTING_META_PREFIX}.group.${settingMetaSegment(settingKey)}.desc`
}

/**
 * 字段名称的词条 key
 *
 * @param settingKey 字段所属设置组的稳定编码
 * @param fieldKey 字段编码
 * @returns 字段名称词条 key
 */
export function settingFieldLabelKey(settingKey: SettingDefinitionType, fieldKey: string): string {
  return `${SETTING_META_PREFIX}.field.${settingMetaSegment(settingKey)}.${fieldKey}`
}

/**
 * 字段说明的词条 key
 *
 * @param settingKey 字段所属设置组的稳定编码
 * @param fieldKey 字段编码
 * @returns 字段说明词条 key
 */
export function settingFieldDescKey(settingKey: SettingDefinitionType, fieldKey: string): string {
  return `${SETTING_META_PREFIX}.fieldDesc.${settingMetaSegment(settingKey)}.${fieldKey}`
}
