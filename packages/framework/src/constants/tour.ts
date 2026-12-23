/** 导览定位点：模板写 `:data-tour="TOUR_ANCHOR.XXX"`，导览定义用 `tourTarget()` 取选择器；宿主的定位点只在这里登记，插件在自己的常量里登记 */
export const TOUR_ANCHOR = Object.freeze({
  /** 内容区，页面级导览只在这里面找目标 */
  PAGE_CONTENT: 'page-content',
  /** 桌面端侧栏外层，含图标栏和树形侧栏 */
  SIDE_NAV: 'side-nav',
  /** 顶栏横排菜单 */
  TOP_MENU: 'top-menu',
  /** 移动端展开菜单的按钮 */
  MOBILE_MENU: 'mobile-menu',
  /** 顶栏菜单搜索 */
  MENU_SEARCH: 'menu-search',
  /** 顶栏后台任务 */
  TASKS: 'tasks',
  /** 顶栏通知铃铛 */
  MESSAGES: 'messages',
  /** 多标签页标签栏 */
  TABS: 'tabs',
  /** 标签栏右侧的全部标签按钮 */
  TAB_LIST: 'tab-list',
  /** 顶栏头像 */
  ACCOUNT: 'account',
  /** 顶栏当前身份：平台标识、租户名称或代入提示 */
  IDENTITY: 'identity',
  /** 偏好设置：导航模式 */
  NAVIGATION_MODE: 'navigation-mode',
  /** 偏好设置：导航样式 */
  NAVIGATION_STYLE: 'navigation-style',
  /** 偏好设置：侧栏宽度与导航深浅 */
  NAVIGATION_DETAILS: 'navigation-details',
  /** 个人中心：顶栏设置卡片 */
  PROFILE_TOPBAR: 'profile-topbar',
  /** 表格筛选栏 */
  TABLE_FILTER: 'table-filter',
  /** 表格工具栏里的筛选视图、筛选模式与筛选设置 */
  TABLE_FILTER_TOOLS: 'table-filter-tools',
  /** 表格工具栏的关键词搜索 */
  TABLE_SEARCH: 'table-search',
  /** 表格列设置按钮 */
  TABLE_COLUMNS: 'table-columns',
  /** 表格可视区域，含表头和表体 */
  TABLE_CONTENT: 'table-content',
  /** 表格分页 */
  TABLE_PAGINATION: 'table-pagination',
  /** 表格全屏按钮 */
  TABLE_MAXIMIZE: 'table-maximize',
  /** 首页编辑态的操作栏 */
  DASHBOARD_TOOLBAR: 'dashboard-toolbar',
  /** 首页编辑态的「管理卡片」按钮 */
  DASHBOARD_LIBRARY: 'dashboard-library',
  /** 首页编辑态卡片的拖动手柄 */
  DASHBOARD_DRAG: 'dashboard-drag',
  /** 首页编辑态卡片的宽度与隐藏按钮 */
  DASHBOARD_CARD_ACTIONS: 'dashboard-card-actions',
})

/** 已登记的导览定位点 */
export type TourAnchor = (typeof TOUR_ANCHOR)[keyof typeof TOUR_ANCHOR]

/**
 * 生成定位点的选择器
 *
 * @param anchor 目标定位点，取 `TOUR_ANCHOR` 或插件登记的定位点
 * @param within 只在这个定位点里面查找，用于把页面级导览限制在内容区
 * @returns CSS 选择器
 */
export function tourTarget(anchor: string, within?: string): string {
  const self = `[data-tour="${anchor}"]`

  return within
    ? `[data-tour="${within}"] ${self}`
    : self
}
