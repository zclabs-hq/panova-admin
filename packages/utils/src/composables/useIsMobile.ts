import { useViewport } from './useViewport'

/**
 * 只供 shadcn-vue 生成的 SidebarProvider 引用，生成代码不手改；其他代码直接用 useViewport
 *
 * @returns 视口宽度小于 md 时为 true 的响应式引用
 */
export function useIsMobile() {
  return useViewport().isMobile
}
