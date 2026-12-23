import type { Ref } from 'vue'
import { ref } from 'vue'

/**
 * 统一管理开关状态，例如弹窗显示和提交中状态
 * @param initialValue 初始开关值，默认关闭
 * @returns 开关状态与置真、置假、取反、赋值方法
 */
export function useBoolean(initialValue = false) {
  /** 封装后的布尔状态，统一对外修改入口 */
  const state: Ref<boolean> = ref(initialValue)

  /** 将开关状态设为开启 */
  function setTrue() {
    state.value = true
  }

  /** 将开关状态设为关闭 */
  function setFalse() {
    state.value = false
  }

  /** 反转当前开关状态 */
  function toggle() {
    state.value = !state.value
  }

  /**
   * 将开关状态设置为指定值
   * @param value 需要写入的目标布尔状态
   */
  function setValue(value: boolean) {
    state.value = value
  }

  return {
    state,
    setTrue,
    setFalse,
    toggle,
    setValue,
  }
}
