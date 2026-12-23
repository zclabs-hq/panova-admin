import type { SysMenuResult } from '@panova/framework/service/api'
import { isMenuButton } from '@panova/framework/enums'
import { fetchMenuTree } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { shallowRef } from 'vue'

/**
 * 菜单树数据：一次拉取当前工作区完整菜单树，树表、锚点和按钮资源都从这里切片
 *
 * @returns 一级菜单列表、加载状态和刷新方法
 */
export function useMenuRootList() {
  /** 菜单树刷新时仅采用最新一次查询结果 */
  const { loading: rootLoading, run } = useRaceGuard()

  /** 后端返回的完整根菜单列表，子节点含按钮 */
  const roots = shallowRef<SysMenuResult[]>([])

  /** 一次拉取当前工作区完整菜单树 */
  async function refresh() {
    await run(async (isStale) => {
      const menuTree = await fetchMenuTree()

      if (isStale()) {
        return
      }
      roots.value = menuTree.filter(root => !isMenuButton(root.type))
    })
  }

  return {
    rootLoading,
    roots,
    refresh,
  }
}
