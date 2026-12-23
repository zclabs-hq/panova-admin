/** 多标签页外观模式的元数据与样式预设统一在此维护 */

/** 单个外观模式的元数据：分段选择文案，以及标签栏、分组与标签在选中/未选中态的类名 */
interface MultiTabModeMeta {
  value: App.MultiTabMode
  /** 分段选择项的多语言文案键名 */
  labelKey: string
  /** 整栏高度与装饰：按钮模式保留内边距，其余模式与常规控件同高 */
  barClass: string
  /** 标签列表容器的外观类，含容器高度：按钮模式按内容收缩并在栏内居中，其余模式撑满标签栏 */
  listClass: string
  /** 按模块分组时外层列表的类：按钮模式去掉整体底槽，改由每组各自一段底槽 */
  groupedListClass: string
  /** 按模块分组时每组的容器类 */
  groupClass: string
  /** 组与组之间是否画竖线分隔；按钮模式每组自带底槽，不再画线 */
  groupDivided: boolean
  /** 组名按钮的高度与悬停底色，和同组标签保持同一高度 */
  groupLabelClass: string
  /** 组收起后打开数徽标的底色，要和所在底槽区分开 */
  groupCountClass: string
  /** 单个标签的高度：按钮模式的底槽带内边距，标签相应矮一档，底槽总高仍落在控件高度档位上 */
  tabClass: string
  /** 选中标签的外观类 */
  activeTabClass: string
  /** 未选中标签的外观类 */
  inactiveTabClass: string
}

/** 多标签页外观清单，新增项需同步联合类型、i18n 和后端校验 */
export const MULTI_TAB_MODES: ReadonlyArray<MultiTabModeMeta> = [
  {
    value: 'button',
    labelKey: 'preferences.multiTabModeButton',
    barClass: 'h-control-prominent',
    listClass: 'scroll-px-1 gap-1 rounded-md bg-muted p-1',
    groupedListClass: 'scroll-px-1 gap-tight',
    groupClass: 'gap-1 rounded-md bg-muted p-1',
    groupDivided: false,
    groupLabelClass: 'h-control-tight hover:bg-background/70',
    groupCountClass: 'bg-background',
    tabClass: 'h-control-tight',
    activeTabClass: 'rounded-md bg-background font-medium text-foreground',
    inactiveTabClass: 'rounded-md text-muted-foreground/80 hover:bg-background/70 hover:text-foreground',
  },
  {
    value: 'pill',
    labelKey: 'preferences.multiTabModePill',
    barClass: 'h-control',
    listClass: 'h-full gap-1',
    groupedListClass: 'h-full gap-tight',
    groupClass: 'h-full gap-1',
    groupDivided: true,
    groupLabelClass: 'h-control hover:bg-accent',
    groupCountClass: 'bg-muted',
    tabClass: 'h-control',
    // 选中态用选中色，和悬停的中性底色拉开；图标随文字一起不透明
    activeTabClass: 'rounded-md option-row-selected [&>svg]:opacity-100',
    inactiveTabClass: 'rounded-md text-muted-foreground/80 hover:bg-accent hover:text-foreground',
  },
  {
    value: 'card',
    labelKey: 'preferences.multiTabModeCard',
    // 底边线画在栏上而不是列表上，列表横向滚动时不会裁掉，下拉按钮下方也连成一条
    barClass: 'h-control shadow-[inset_0_-1px_0_var(--border)]',
    listClass: 'h-full scroll-pl-1 items-end gap-1 pl-1',
    groupedListClass: 'h-full scroll-pl-1 items-end gap-tight pl-1',
    groupClass: 'h-full items-end gap-1',
    groupDivided: true,
    groupLabelClass: 'h-control hover:bg-accent',
    groupCountClass: 'bg-muted',
    tabClass: 'h-control',
    // 两种状态保留相同边框尺寸，选中时只隐藏底边颜色，避免文字上下移动
    activeTabClass: 'rounded-t-md border border-border border-b-transparent bg-background font-medium text-foreground',
    inactiveTabClass: 'rounded-t-md border border-border bg-muted text-muted-foreground/80 hover:bg-muted/45 hover:text-foreground',
  },
  {
    value: 'line',
    labelKey: 'preferences.multiTabModeLine',
    barClass: 'h-control',
    listClass: 'h-full gap-1',
    groupedListClass: 'h-full gap-tight',
    groupClass: 'h-full gap-1',
    groupDivided: true,
    groupLabelClass: 'h-control hover:bg-accent',
    groupCountClass: 'bg-muted',
    tabClass: 'h-control',
    // 指示线画在内部，不占用文字的垂直空间
    activeTabClass: 'font-medium text-foreground shadow-[inset_0_-2px_0_var(--primary)]',
    inactiveTabClass: 'text-muted-foreground/80 hover:text-foreground',
  },
]

/** 按模式取值索引样式预设；未知取值用清单第一项 */
const MULTI_TAB_MODE_MAP = new Map(MULTI_TAB_MODES.map(mode => [mode.value, mode]))

/** 快捷序号最多编到 9，对应 Alt 加 1 到 9 */
export const MULTI_TAB_SHORTCUT_LIMIT = 9

/**
 * 取指定外观模式的样式预设
 * 未知取值（例如后端下发了尚未支持的模式）回退到清单首项
 *
 * @param mode 当前生效的外观模式取值
 * @returns 对应模式的元数据与样式预设
 */
export function getMultiTabMode(mode: App.MultiTabMode): MultiTabModeMeta {
  return MULTI_TAB_MODE_MAP.get(mode) ?? MULTI_TAB_MODES[0]
}
