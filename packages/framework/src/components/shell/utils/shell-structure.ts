import type { NavDarkState, NavModeMeta } from '@panova/framework/constants/nav-mode'

/** 外壳的两组纯判断：按导航模式、设备和当前菜单路径决定渲染哪些区域，以及各导航容器是否按深色渲染；不依赖 Vue，`ShellLayout` 只负责把响应式输入接进来 */

/** 顶栏横排菜单里目录项的展开方式 */
export type HeaderNavExpand = 'dropdown' | 'panel' | 'none'

/** 顶栏横排菜单的参数，按模式整体传给 `HeaderNav` */
export interface HeaderNavConfig {
  /** 横排的菜单项，按分组顺序连续排列，不显示分组标题 */
  items: App.MenuEntry[]
  /** 项前是否显示图标 */
  showIcon: boolean
  /** 目录项的展开方式：dropdown 悬停下拉，panel 点击或悬停面板，none 点击进入首个页面 */
  expand: HeaderNavExpand
  /** 当前页面所在的那一项，用导航选中色标出；当前页面不在菜单里时为空 */
  activeKey: string | undefined
}

/** 决定外壳结构的输入 */
export interface ShellStructureInput {
  /** 当前导航模式的区域组成 */
  mode: NavModeMeta
  /** 移动端不管设了哪种模式都按侧边单栏渲染 */
  isMobile: boolean
  /** 当前页面所在的一级、二级、三级菜单，页面不在菜单里时为空；各导航容器的选中项都按它算 */
  trail: App.MenuEntry[]
  /** 最近一次命中的菜单路径；当前页面不在菜单里时沿用它决定区域和菜单项，布局宽度不跳变 */
  lastTrail: App.MenuEntry[]
  /** 当前身份可见的菜单树 */
  menuTree: App.MenuEntry[]
}

/** 外壳要渲染哪些区域，以及各区域的菜单项 */
export interface ShellStructure {
  /** 桌面端的三种顶部模式：一级横排在顶栏里，侧边导航从二级开始 */
  topMode: boolean
  /** 桌面端有图标栏 */
  railLayout: boolean
  /** 图标栏的菜单项：侧边模式放一级，顶部双栏放当前一级的下级 */
  railItems: App.MenuEntry[]
  /** 图标栏里当前页面所在的那一项 */
  railActiveKey: string | undefined
  /** 图标栏右侧有第二栏 */
  secondColumn: boolean
  /** 第二栏渲染哪一项的下级 */
  secondRoot: App.MenuEntry | undefined
  /** 没有图标栏时显示树形侧栏 */
  sidebarVisible: boolean
  /** 树形侧栏只渲染这一项的下级；渲染完整菜单时为空 */
  sidebarRoot: App.MenuEntry | undefined
  /** 第二栏或树形侧栏第一层里当前页面所在的那一项 */
  sidebarActiveKey: string | undefined
  /** 桌面端有图标栏或树形侧栏 */
  sideNavVisible: boolean
  /** 顶栏横排菜单的参数，没有横排菜单时为空 */
  headerNav: HeaderNavConfig | undefined
  /** 顶栏显示折叠按钮 */
  headerCollapseButton: boolean
}

/**
 * 按导航模式和当前菜单路径算出外壳结构
 * 一级是页面时没有下级可展示：侧边双栏只剩图标栏，侧边横排的顶栏不显示横排菜单，顶部单栏不显示侧栏，顶部双栏不显示图标栏和第二栏；顶部双栏的二级是页面时只显示图标栏
 *
 * 当前页面不在菜单里时（如个人中心）沿用最近一次的菜单路径排布区域，但各导航容器都不标选中项
 *
 * @param input 导航模式、设备、当前和最近一次的菜单路径以及菜单树
 * @returns 各区域显示与否、菜单项及选中项
 */
export function buildShellStructure(input: ShellStructureInput): ShellStructure {
  const { mode, isMobile, trail, lastTrail, menuTree } = input

  const layoutTrail = trail.length ? trail : lastTrail

  const topMode = !isMobile && mode.headerSpansPage

  // 图标栏菜单项和第二栏根节点所在的层级：侧边模式是一级，顶部双栏是二级
  const railLevel = topMode ? 1 : 0

  const firstLevelChildren = layoutTrail[0]?.children ?? []

  const railItems = topMode ? firstLevelChildren : menuTree

  // 顶部双栏的一级是页面时图标栏没有内容，整列不显示，内容区占满
  const railLayout = !isMobile && mode.hasRail && (!topMode || railItems.length > 0)

  const secondRoot = layoutTrail[railLevel]

  // 所属的那一级是页面时不显示第二栏，只留图标栏
  const secondColumn = railLayout && mode.hasSidebar && (secondRoot?.children?.length ?? 0) > 0

  // 移动端和侧边单栏渲染完整菜单；顶部单栏只放当前一级的下级，一级是页面时不显示；顶部下拉没有侧栏
  const sidebarVisible = !topMode || (mode.hasSidebar && !mode.hasRail && firstLevelChildren.length > 0)

  /** 侧边横排放当前一级的下级，一级是页面时不显示；顶部模式放全部一级，没有菜单时显示空菜单文案；顶部下拉的目录打开下拉面板，顶部单栏、顶部双栏的下级在侧栏里，目录只点击跳转 */
  let headerNav: HeaderNavConfig | undefined
  if (topMode) {
    headerNav = {
      items: menuTree,
      showIcon: true,
      expand: mode.hasSidebar ? 'none' : 'panel',
      activeKey: trail[0]?.key,
    }
  }
  else if (railLayout && mode.hasHeaderMenu && firstLevelChildren.length) {
    headerNav = {
      items: firstLevelChildren,
      showIcon: false,
      expand: 'dropdown',
      activeKey: trail[1]?.key,
    }
  }

  return {
    topMode,
    railLayout,
    railItems,
    railActiveKey: trail[railLevel]?.key,
    secondColumn,
    secondRoot,
    sidebarVisible,
    sidebarRoot: topMode ? layoutTrail[0] : undefined,
    // 第二栏放图标栏那一级的下级；树形侧栏在顶部模式下放一级的下级，否则放完整菜单
    sidebarActiveKey: trail[secondColumn
      ? railLevel + 1
      : railLevel]?.key,
    sideNavVisible: railLayout || sidebarVisible,
    headerNav,
    /** 桌面端没有可折叠的侧栏时隐藏，顶部模式的折叠按钮在侧栏里；移动端抽屉触发器照常显示 */
    headerCollapseButton: isMobile || (mode.hasSidebar && !topMode),
  }
}

/** 决定深色导航落在哪一层的输入 */
export interface ShellDarkInput {
  /** 导航样式 */
  layout: App.LayoutMode
  /** 两个深色开关的生效值 */
  navDark: NavDarkState
  /** 当前是深色主题：导航本来就是深色，深色导航不再生效 */
  isDark: boolean
  /** 移动端只在抽屉内容上处理深色 */
  isMobile: boolean
  /** 桌面端顶栏是否横跨整页 */
  headerSpanning: boolean
  /** 桌面端有图标栏或树形侧栏 */
  sideNavVisible: boolean
}

/** 各导航容器是否按深色渲染，以及深色主题类名加在哪一层 */
export interface ShellDarkPlan {
  /** 侧栏、图标栏和第二栏按深色渲染 */
  sidebar: boolean
  /** 顶栏按深色渲染 */
  header: boolean
  /** 嵌入式下整个外壳变深：导航容器没有自己的底色，铺在外壳上，深色主题类名加在外壳根节点，内容卡片仍用浅色 */
  shell: boolean
  /** 经典、浮动式下侧栏容器单独应用深色主题类名 */
  sidebarScoped: boolean
  /** 顶栏单独应用深色主题类名；外壳变深且顶栏横跨整页时顶栏铺在外壳上，不再单独加 */
  headerScoped: boolean
  /** 浮动式有深色导航：所有卡片去掉阴影，深色卡片和浅色外壳之间不再叠一层阴影 */
  floatingFlat: boolean
}

/**
 * 算出深色导航落在哪一层
 * 嵌入式下有侧边导航时看深色侧栏；顶栏横跨整页时它也铺在外壳上，深色顶栏同样让外壳变深
 *
 * @param input 导航样式、两个深色开关的生效值、主题、设备和结构结果
 * @returns 各容器是否深色，以及深色主题类名的应用位置
 */
export function getShellDarkPlan(input: ShellDarkInput): ShellDarkPlan {
  const { layout, navDark, isDark, isMobile, headerSpanning, sideNavVisible } = input

  const sidebar = !isDark && navDark.sidebar

  const header = !isDark && navDark.header

  // 嵌入式下深色侧栏或横跨整页的深色顶栏都铺在外壳上，整个外壳变深
  const shell = !isMobile && layout === 'inset' && ((sidebar && sideNavVisible) || (header && headerSpanning))

  // 外壳未使用深色时，侧栏容器单独应用深色主题类名
  const sidebarScoped = !isMobile && !shell && sidebar && sideNavVisible

  return {
    sidebar,
    header,
    shell,
    sidebarScoped,
    headerScoped: header && !(shell && headerSpanning),
    floatingFlat: !isMobile && layout === 'floating' && (sidebarScoped || header),
  }
}
