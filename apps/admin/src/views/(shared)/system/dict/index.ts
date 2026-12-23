/**
 * 字典公共层只导出页面主体和装配方法；路由入口仍由平台、工作区分别维护
 */
export { default as DictPage } from './components/DictPage.vue'
export { useDictPage } from './composables/useDictPage'
