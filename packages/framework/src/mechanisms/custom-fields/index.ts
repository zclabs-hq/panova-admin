// 自定义字段共享机制，对外导出表单分组、默认值填充、表单错误提取与表格列构造
export { buildCustomFieldColumns } from './columns'
export type { ExtFieldsRow } from './columns'
export { default as CustomFieldFormSection } from './CustomFieldFormSection.vue'
export { withRequiredBooleanDefaults } from './defaults'
export { CUSTOM_FIELDS_FORM_NAME, pickCustomFieldErrors } from './errors'
