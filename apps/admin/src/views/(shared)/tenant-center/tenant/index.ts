/**
 * 共享租户选择器只导出组件、公开类型和展示函数
 * 不得新增 index.vue，避免进入动态页面入口
 */
export { default as TenantPicker } from './components/TenantPicker.vue'
export type { TenantSelectOption } from './shared'
