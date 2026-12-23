declare global {
  namespace App {
    /** 侧边栏菜单项 */
    interface MenuEntry {
      key: string
      label: string
      icon?: import('vue').Component
      path?: string
      children?: MenuEntry[]
      /** 外部链接地址；填写后会通过 `window.open` 打开，不加入路由和多标签页 */
      linkUrl?: string
      /** 顶层分组的多语言文案键；只在整理菜单分组时临时使用 */
      groupLabel?: string
    }

    /** 侧边栏分组；分组文案相同的顶层菜单会放在一起 */
    interface MenuGroup {
      /** 分组标题的多语言文案键 */
      label: string
      items: MenuEntry[]
    }
  }
}

export {}
