import { useClipboard } from '@panova/ui/composables/useClipboard'
import { listIconNames } from '@panova/ui/lib/icons'
import { computed, ref } from 'vue'

/** 一次最多渲染的图标数，全部两千多个同时渲染会明显卡顿 */
const ICON_RENDER_LIMIT = 240

/**
 * 图标库演示：按名称搜索 lucide 图标，点击复制名称
 *
 * @returns 搜索词、命中结果与复制操作
 */
export function useIconPlayground() {
  /** 图标名称搜索词 */
  const keyword = ref('')

  /** 全部可用图标名称 */
  const allNames = listIconNames()

  /** 名称包含搜索词的图标，不区分大小写 */
  const matchedNames = computed(() => {
    const query = keyword.value.trim().toLowerCase()

    return query
      ? allNames.filter(name => name.toLowerCase().includes(query))
      : allNames
  })

  /** 本次实际渲染的图标 */
  const visibleNames = computed(() => matchedNames.value.slice(0, ICON_RENDER_LIMIT))

  /** 命中数超过渲染上限，需要提示继续输入缩小范围 */
  const truncated = computed(() => matchedNames.value.length > ICON_RENDER_LIMIT)

  /** 复制图标名称，菜单配置的图标字段直接粘贴使用 */
  const { copy } = useClipboard()

  /**
   * 复制图标名称
   * @param name 用户点击的图标名称
   */
  function copyName(name: string) {
    void copy(name)
  }

  return {
    keyword,
    total: allNames.length,
    matchedNames,
    visibleNames,
    truncated,
    renderLimit: ICON_RENDER_LIMIT,
    copyName,
  }
}
