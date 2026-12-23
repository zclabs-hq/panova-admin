import { useAppStore } from '@panova/framework/stores/app'
import { useMagicKeys, whenever } from '@vueuse/core'
import { computed } from 'vue'

/** 按 Command+K（macOS）或 Ctrl+K（Windows/Linux）打开命令菜单 */
export function useHotkeys() {
  /** 快捷键控制的应用偏好与面板状态 */
  const appStore = useAppStore()

  /** 当前按键组合的响应式状态 */
  const keys = useMagicKeys()

  // 搜索功能关闭时不响应；侧栏折叠快捷键由侧栏组件负责处理
  whenever(
    computed(
      () => appStore.settings.searchVisible && (keys['Meta+k'].value || keys['Ctrl+k'].value),
    ),
    () => appStore.toggleCommandMenu(),
  )
}
