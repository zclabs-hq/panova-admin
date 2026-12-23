import { breakpointsTailwind, createSharedComposable, useBreakpoints } from '@vueuse/core'

/**
 * 全站共用的两个断点，数值取 Tailwind 默认档位，与模板里的 `md:`、`lg:` 前缀一致
 * 需要改变布局结构时才用，单纯的样式变化仍写成 CSS 断点；所有调用共享同一组 matchMedia 监听
 *
 * @returns isMobile：宽度小于 md（768px），侧栏收成抽屉、主从布局改单栏、筛选栏单列；isCompact：宽度小于 lg（1024px），两栏页面改为上下排列、设置与个人中心的导航收成选择按钮、面包屑收起上级路径
 */
export const useViewport = createSharedComposable(() => {
  /** Tailwind 默认档位的断点集合 */
  const breakpoints = useBreakpoints(breakpointsTailwind)

  return {
    isMobile: breakpoints.smaller('md'),
    isCompact: breakpoints.smaller('lg'),
  }
})
