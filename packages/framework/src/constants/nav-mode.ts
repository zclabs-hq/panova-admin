/** 导航模式的清单、各模式包含的区域，以及深色导航是否生效的判断统一在此维护 */

/** 单个导航模式的元数据：选择卡文案，以及这个模式在桌面端由哪些区域组成 */
export interface NavModeMeta {
  /** 导航模式取值，与偏好字段 `navMode` 一致 */
  value: App.NavMode
  /** 模式名称的多语言文案键名 */
  labelKey: string
  /** 模式说明的多语言文案键名 */
  descKey: string
  /** 顶栏是否横跨整个页面；侧边单栏要看「顶栏占满宽度」开关，这里记的是开关关闭时的结构 */
  headerSpansPage: boolean
  /** 是否有图标栏 */
  hasRail: boolean
  /** 是否有树形侧栏，图标栏右侧的第二栏也算 */
  hasSidebar: boolean
  /** 顶栏里是否有横排菜单；有的话搜索收成图标按钮 */
  hasHeaderMenu: boolean
}

/** 导航模式清单，新增项需同步联合类型、i18n 和后端偏好校验 */
export const NAV_MODES: ReadonlyArray<NavModeMeta> = [
  {
    value: 'side-single',
    labelKey: 'preferences.navModeSideSingle',
    descKey: 'preferences.navModeSideSingleDesc',
    headerSpansPage: false,
    hasRail: false,
    hasSidebar: true,
    hasHeaderMenu: false,
  },
  {
    value: 'side-dual',
    labelKey: 'preferences.navModeSideDual',
    descKey: 'preferences.navModeSideDualDesc',
    headerSpansPage: false,
    hasRail: true,
    hasSidebar: true,
    hasHeaderMenu: false,
  },
  {
    value: 'side-strip',
    labelKey: 'preferences.navModeSideStrip',
    descKey: 'preferences.navModeSideStripDesc',
    headerSpansPage: false,
    hasRail: true,
    hasSidebar: false,
    hasHeaderMenu: true,
  },
  {
    value: 'top-dropdown',
    labelKey: 'preferences.navModeTopDropdown',
    descKey: 'preferences.navModeTopDropdownDesc',
    headerSpansPage: true,
    hasRail: false,
    hasSidebar: false,
    hasHeaderMenu: true,
  },
  {
    value: 'top-single',
    labelKey: 'preferences.navModeTopSingle',
    descKey: 'preferences.navModeTopSingleDesc',
    headerSpansPage: true,
    hasRail: false,
    hasSidebar: true,
    hasHeaderMenu: true,
  },
  {
    value: 'top-dual',
    labelKey: 'preferences.navModeTopDual',
    descKey: 'preferences.navModeTopDualDesc',
    headerSpansPage: true,
    hasRail: true,
    hasSidebar: true,
    hasHeaderMenu: true,
  },
]

/** 树形侧栏宽度的取值范围（rem） */
interface SidebarWidthRange {
  /** 最窄宽度 */
  min: number
  /** 最宽宽度 */
  max: number
  /** 滑块步长 */
  step: number
}

/** 树形侧栏宽度范围，与后端校验一致，兼顾下级菜单缩进和内容区宽度 */
export const SIDEBAR_WIDTH_RANGE: Readonly<SidebarWidthRange> = Object.freeze({
  min: 14,
  max: 20,
  step: 0.5,
})

/** 按模式取值索引元数据 */
const NAV_MODE_MAP = new Map(NAV_MODES.map(mode => [mode.value, mode]))

/**
 * 取指定导航模式的元数据
 * 未知取值（例如后端下发了尚未支持的模式）回退到清单首项侧边单栏
 *
 * @param mode 当前生效的导航模式取值
 * @returns 对应模式的元数据
 */
export function getNavMode(mode: App.NavMode): NavModeMeta {
  return NAV_MODE_MAP.get(mode) ?? NAV_MODES[0]
}

/**
 * 当前模式有没有侧边导航；有图标栏或侧栏都算，只有顶部下拉两者都没有
 *
 * @param mode 导航模式元数据
 * @returns 有图标栏或侧栏时返回 true
 */
export function hasSideNav(mode: NavModeMeta): boolean {
  return mode.hasRail || mode.hasSidebar
}

/**
 * 桌面端顶栏是否横跨整页；侧边单栏开了「顶栏占满宽度」也算，移动端由布局组件忽略该设置
 *
 * @param settings 导航模式和顶栏占满宽度的取值
 * @returns 顶栏横跨整页时返回 true
 */
export function isHeaderSpanningPage(settings: Pick<App.AppSettings, 'navMode' | 'headerFullWidth'>): boolean {
  const mode = getNavMode(settings.navMode)

  return mode.headerSpansPage || (mode.value === 'side-single' && settings.headerFullWidth)
}

/** 判断深色导航需要的偏好字段 */
type NavDarkSettings = Pick<App.AppSettings, 'navMode' | 'layout' | 'headerFullWidth' | 'sidebarDark' | 'headerDark'>

/** 深色导航的生效结果；不含主题判断，深色主题下由布局组件跳过 */
export interface NavDarkState {
  /** 侧栏、第二栏和图标栏是否按深色渲染 */
  sidebar: boolean
  /** 顶栏是否按深色渲染 */
  header: boolean
  /** 两个开关是否联动：嵌入式且顶栏横跨整页、同时有侧边导航时，顶栏和侧栏使用同一背景色 */
  linked: boolean
}

/**
 * 计算深色侧栏和深色顶栏的生效值，偏好控件和布局组件共用
 * 只看偏好本身，不看当前主题和视口：系统设置改的是默认值，开关显示不能随管理员自己的主题变化
 *
 * @param settings 导航模式、导航样式、顶栏占满宽度和两个深色开关的取值
 * @returns 侧栏、顶栏各自是否深色，以及两个开关是否联动
 */
export function getNavDarkState(settings: NavDarkSettings): NavDarkState {
  const mode = getNavMode(settings.navMode)

  const sideNav = hasSideNav(mode)

  // 嵌入式下顶栏和侧栏都没有自己的底色，一深一浅会在交界处断开
  const linked = settings.layout === 'inset' && isHeaderSpanningPage(settings) && sideNav

  if (linked) {
    // 联动时任一字段为开就两处都深，控件切换时再把同一个值写回两个字段
    const dark = settings.sidebarDark || settings.headerDark

    return { sidebar: dark, header: dark, linked }
  }
  return { sidebar: sideNav && settings.sidebarDark, header: settings.headerDark, linked }
}
