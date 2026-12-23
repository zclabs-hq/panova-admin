import { useNavigation } from '@panova/framework/composables/useNavigation'
import { useSidebar } from '@panova/ui/components/ui/sidebar'
import { computed } from 'vue'
import { findFirstLinkUrl, findFirstPagePath } from '../utils/menu-path'

/**
 * 外壳导航的菜单逻辑：当前页面路径，以及打开、预加载菜单项的统一入口
 * 依赖 `useSidebar`，只在 `SidebarProvider` 内的组件里用
 *
 * @returns 当前路径和打开、预加载菜单项的方法
 */
export function useNavMenu() {
  const { route, navigateTo, preloadRoute } = useNavigation()

  /** 移动端侧栏是抽屉，选完菜单要收起 */
  const { isMobile, setOpenMobile } = useSidebar()

  /** 当前页面路径，高亮和展开都按它判断 */
  const currentPath = computed(() => route.path)

  /** 移动端收起侧栏抽屉；桌面侧栏常驻，不受影响 */
  function closeMobileSidebar() {
    if (isMobile.value)
      setOpenMobile(false)
  }

  /**
   * 在新窗口打开菜单外链
   *
   * @param url 外链地址
   */
  function openExternal(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer')
    closeMobileSidebar()
  }

  /**
   * 进入菜单对应的页面；点的是当前页时路由不变，也直接收起抽屉
   *
   * @param path 页面路径
   */
  function openPage(path: string) {
    navigateTo(path)
    closeMobileSidebar()
  }

  /**
   * 指针移到菜单项时提前下载页面代码，减少点击后的等待
   *
   * @param path 页面路径
   */
  function preloadPage(path: string) {
    preloadRoute(path)
  }

  /**
   * 指针移到任意菜单项时预加载它会打开的页面；外链和下面只有外链的目录不预加载
   *
   * @param item 指针所在的菜单项
   */
  function preloadMenuEntry(item: App.MenuEntry) {
    if (item.linkUrl)
      return

    const path = findFirstPagePath(item)

    if (path)
      preloadPage(path)
  }

  /**
   * 打开任意菜单项：外链新窗口打开，页面直接跳转，目录跳到它下面第一个可访问的页面
   * 目录下只有外链时打开第一个外链，不加提示；这种配置很少见，不为它多做一层交互
   *
   * @param item 用户点击的菜单项
   */
  function openMenuEntry(item: App.MenuEntry) {
    if (item.linkUrl) {
      openExternal(item.linkUrl)
      return
    }

    const path = findFirstPagePath(item)

    if (path) {
      openPage(path)
      return
    }

    const linkUrl = findFirstLinkUrl(item)

    if (linkUrl)
      openExternal(linkUrl)
  }

  return {
    currentPath,
    closeMobileSidebar,
    openExternal,
    openPage,
    preloadPage,
    preloadMenuEntry,
    openMenuEntry,
  }
}
