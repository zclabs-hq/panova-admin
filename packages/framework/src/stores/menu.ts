import { findTreeNode } from '@panova/utils/tree'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/** 命令菜单最多展示的最近访问条数 */
const RECENT_MENU_LIMIT = 5

/** 当前身份对应的导航分组与动态路由状态 */
export const useMenuStore = defineStore('menu', () => {
  /** 侧边栏菜单分组；没有 `groupLabel` 的顶层菜单放进默认导航组 */
  const menuGroups = ref<App.MenuGroup[]>([])

  /** 把所有分组中的菜单合并为一份顶层菜单列表 */
  const menuTree = computed(() => menuGroups.value.flatMap(group => group.items))

  /** 只在当前身份下记录菜单路径，忽略详情参数和搜索条件 */
  const recentPaths = ref<string[]>([])

  /** 从当前页离开后才把它列入最近访问 */
  let currentPath = ''

  /**
   * 导航成功后更新访问顺序，当前页不占最近访问的名额
   * @param path 不含查询参数和锚点的路由路径
   */
  function recordVisit(path: string) {
    if (currentPath === path)
      return

    const previous = recentPaths.value.filter(item => item !== path)

    if (currentPath)
      previous.unshift(currentPath)
    recentPaths.value = previous.slice(0, RECENT_MENU_LIMIT)
    currentPath = findTreeNode(menuTree.value, item => item.path === path)
      ? path
      : ''
  }

  /**
   * 设置侧边栏分组
   *
   * @param groups 新的侧边栏分组列表
   */
  function setMenuGroups(groups: App.MenuGroup[]) {
    menuGroups.value = groups
  }

  /** 重置菜单状态 */
  function resetMenu() {
    menuGroups.value = []
    currentPath = ''
    recentPaths.value = []
  }

  return {
    menuGroups,
    menuTree,
    recentPaths,
    recordVisit,
    setMenuGroups,
    resetMenu,
  }
})
