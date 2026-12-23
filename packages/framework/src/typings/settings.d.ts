declare global {
  namespace App {
    /** 主题模式 */
    type ThemeMode = 'light' | 'dark' | 'system'

    /** 当前支持的 13 套配色标识 */
    type ColorScheme =
      | 'classic'
      | 'slate'
      | 'neutral'
      | 'blue'
      | 'violet'
      | 'rose'
      | 'red'
      | 'orange'
      | 'yellow'
      | 'stone'
      | 'green'
      | 'olive'
      | 'teal'

    /** 应用尺寸选项，通过 `html` 上的 `size-*` 类名把基础字号调整为 12–18 px */
    type AppSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

    /** 界面字重方案，统一调整正文、标签和标题 */
    type FontWeightMode = 'standard' | 'heavier'

    /** 圆角预设 (rem) */
    type RadiusPreset = 0 | 0.3 | 0.5 | 0.625 | 0.75 | 1

    /** 导航样式：经典、嵌入式、浮动式，作用于侧栏、图标栏和顶栏 */
    type LayoutMode = 'sidebar' | 'inset' | 'floating'

    /** 导航模式：菜单放在侧边还是顶部，取值清单见 `packages/framework/src/constants/nav-mode.ts` */
    type NavMode = 'side-single' | 'side-dual' | 'side-strip' | 'top-dropdown' | 'top-single' | 'top-dual'

    /** 语言 */
    type AppLocale = 'zh-CN' | 'en-US'

    /** 多标签页外观：button 按钮、pill 胶囊、card 卡片、line 指示线 */
    type MultiTabMode = 'button' | 'pill' | 'card' | 'line'

    /** 应用全局设置；登录后由服务端同步，只有登录前语言单独保存在浏览器 */
    interface AppSettings {
      /** 主题模式 */
      themeMode: ThemeMode
      /** 完整配色方案 */
      colorScheme: ColorScheme
      /** 全局灰度显示 */
      grayscale: boolean
      /** 状态颜色与图标辨识增强 */
      colorWeak: boolean
      /** 界面尺寸 */
      appSize: AppSize
      /** 本机字体族名称，system 表示沿用系统字体栈 */
      fontFamily: string
      /** 界面字重方案 */
      fontWeightMode: FontWeightMode
      /** 圆角大小 (rem) */
      radius: RadiusPreset
      /** 导航样式 */
      layout: LayoutMode
      /** 导航模式 */
      navMode: NavMode
      /** 顶栏横跨整个页面，侧栏放到顶栏下方；只在侧边单栏且非移动端时生效 */
      headerFullWidth: boolean
      /** 树形侧栏展开时的宽度（rem），图标栏不受影响；只在有树形侧栏的导航模式且非移动端时生效 */
      sidebarWidth: number
      /** 深色侧栏，侧栏和图标栏改用深色底；只在浅色主题下生效 */
      sidebarDark: boolean
      /** 深色顶栏；只在浅色主题下生效 */
      headerDark: boolean
      /** 应用语言 */
      locale: AppLocale
      /** 是否显示全局搜索按钮 */
      searchVisible: boolean
      /** 是否显示多标签页导航栏 */
      multiTabVisible: boolean
      /** 多标签页是否支持拖拽排序（只在 multiTabVisible 开启时生效） */
      multiTabDraggable: boolean
      /** 多标签页是否支持中键关闭（只在 multiTabVisible 开启时生效） */
      multiTabMiddleClose: boolean
      /** 多标签页外观样式（只在 multiTabVisible 开启时生效） */
      multiTabMode: MultiTabMode
      /** 多标签页按所属一级菜单分组，组名可点击收起（只在 multiTabVisible 开启时生效） */
      multiTabGrouped: boolean
      /** 多标签页显示 1–9 快捷序号，Alt 加数字切换（只在 multiTabVisible 开启时生效） */
      multiTabNumbered: boolean
      /** 地区时区标识，例如 Asia/Shanghai；日期时间按这个时区显示和解释 */
      timeZone: string
    }
  }
}

export {}
