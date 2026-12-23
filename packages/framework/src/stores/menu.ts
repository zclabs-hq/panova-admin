import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/** 当前身份对应的导航分组与动态路由状态 */
export const useMenuStore = defineStore('menu', () => {
  /** 侧边栏菜单分组；没有 `groupLabel` 的顶层菜单放进默认导航组 */
  const menuGroups = ref<App.MenuGroup[]>([])

  /** 把所有分组中的菜单合并为一份顶层菜单列表 */
  const menuTree = computed(() => menuGroups.value.flatMap(group => group.items))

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
  }

  return {
    menuGroups,
    menuTree,
    setMenuGroups,
    resetMenu,
  }
})
