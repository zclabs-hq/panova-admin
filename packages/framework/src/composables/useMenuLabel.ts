import { useI18n } from 'vue-i18n'

/** 取显示名称所需的菜单字段 */
export interface MenuLabelSource {
  /** 菜单名称，没有可用翻译时显示它 */
  name: string
  /** 多语言 Key，存在对应翻译时优先显示 */
  i18nKey?: string
}

/**
 * 菜单标题翻译：后端菜单允许直接写名称，只有存在的翻译 key 才交给 i18n
 * 不依赖侧栏上下文，命令面板、菜单管理、角色授权这类页面也能用
 *
 * @returns 把菜单标题或菜单记录转成当前语言文案的函数
 */
export function useMenuLabel() {
  const { t, te } = useI18n()

  /**
   * 取菜单标题的显示文案
   *
   * @param label 后端菜单标题或前端翻译键
   * @returns 有翻译时返回译文，否则原样返回
   */
  function displayLabel(label: string): string {
    return te(label)
      ? t(label)
      : label
  }

  /**
   * 取菜单记录的显示名称：多语言 Key 有翻译时用译文，否则用菜单名称
   *
   * @param menu 带名称和多语言 Key 的菜单、按钮记录
   * @returns 当前语言下的显示名称
   */
  function menuName(menu: MenuLabelSource): string {
    const key = menu.i18nKey?.trim()

    return key && te(key)
      ? t(key)
      : menu.name
  }

  return { displayLabel, menuName }
}
