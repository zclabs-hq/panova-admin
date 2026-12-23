import type { InjectionKey, Ref } from 'vue'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { inject, nextTick, onBeforeUnmount, provide, readonly, ref, watch } from 'vue'

// 弹层打开时内容常要先读数据，骨架和真实内容高度不同，居中的弹层会跟着伸缩；
// 弹层在打开时先隐藏内容，等里面的 LoadingState 全部换成真实内容再显示，读得慢时到时限照常显示骨架

/** 弹层等待内容就绪的最长时间，单位毫秒 */
const READY_WAIT_MAX = 300

/** 弹层提供给内部加载占位的登记入口 */
interface ContentReadyScope {
  /**
   * 登记一处正在加载的内容
   *
   * @returns 撤销这次登记的函数
   */
  hold: () => () => void
}

/** 弹层登记入口的注入键 */
const CONTENT_READY_KEY: InjectionKey<ContentReadyScope> = Symbol('content-ready')

/**
 * 弹层提供登记入口，打开时等内部的加载占位结束再显示内容
 *
 * @param open 弹层是否打开
 * @returns 内容是否可以显示
 */
export function provideContentReady(open: Ref<boolean>) {
  /** 内容可以显示，关闭和等待结束时都为真 */
  const { state: ready, setTrue: showContent, setFalse: hideContent } = useBoolean(true)

  /** 正在加载的占位数量 */
  const loadingCount = ref(0)

  /** 等待时限的计时器 */
  let timer: ReturnType<typeof setTimeout> | undefined

  /** 结束等待，显示内容 */
  function finishWaiting() {
    clearTimeout(timer)
    timer = undefined
    showContent()
  }

  // 打开时先隐藏，等内容渲染一轮后再看有没有占位：没有就立即显示，有就等占位结束或到时限
  watch(open, async (value) => {
    if (!value) {
      finishWaiting()
      return
    }
    hideContent()
    timer = setTimeout(finishWaiting, READY_WAIT_MAX)
    await nextTick()
    if (loadingCount.value === 0)
      finishWaiting()
  }, { immediate: true })

  // 等待中的最后一处占位换成真实内容时显示；显示后再出现的占位（如搜索）不影响
  watch(loadingCount, (count) => {
    if (count === 0 && !ready.value)
      finishWaiting()
  })

  onBeforeUnmount(() => clearTimeout(timer))

  provide(CONTENT_READY_KEY, {
    /**
     * 登记一处正在加载的内容
     *
     * @returns 撤销这次登记的函数
     */
    hold() {
      loadingCount.value += 1

      // 已撤销，避免重复扣减
      let released = false

      return () => {
        if (released)
          return
        released = true
        loadingCount.value -= 1
      }
    },
  })

  return {
    ready: readonly(ready),
  }
}

/** 加载占位向所在弹层登记，卸载时撤销；不在这类弹层里时不做处理 */
export function injectContentReady() {
  const scope = inject(CONTENT_READY_KEY, null)

  if (!scope)
    return
  onBeforeUnmount(scope.hold())
}
