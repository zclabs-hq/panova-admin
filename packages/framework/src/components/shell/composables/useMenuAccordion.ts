import type { MaybeRefOrGetter } from 'vue'
import { ref, toValue, watchEffect } from 'vue'
import { containsPath } from '../utils/menu-path'
import { useNavMenu } from './useNavMenu'

/**
 * 侧栏同一层目录的手风琴展开状态：同一时间只展开一项，当前页面所在的目录自动展开
 * 依赖 `useNavMenu`，只在 `SidebarProvider` 内的组件里用
 *
 * @param items 这一层的菜单项
 * @returns 当前展开项的 key 和切换展开的方法
 */
export function useMenuAccordion(items: MaybeRefOrGetter<App.MenuEntry[]>) {
  const { currentPath } = useNavMenu()

  /** 当前展开的目录，全部收起时为 null */
  const openKey = ref<Nullable<string>>(null)

  // 页面或菜单变化后展开当前页面所在的目录；当前页面不在这一层时保留用户的展开状态
  watchEffect(() => {
    const hit = toValue(items).find(item => item.children?.length && containsPath(item, currentPath.value))

    if (hit)
      openKey.value = hit.key
  })

  /**
   * 展开或收起目录，展开时收起同一层的其他目录
   *
   * @param key 用户点击的目录 key
   */
  function toggle(key: string) {
    openKey.value = openKey.value === key
      ? null
      : key
  }

  return {
    openKey,
    toggle,
  }
}
