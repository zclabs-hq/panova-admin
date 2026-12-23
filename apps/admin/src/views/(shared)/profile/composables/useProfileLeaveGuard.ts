import type { ComponentPublicInstance, Ref } from 'vue'
import { onBeforeRouteLeave } from '@panova/framework/router'
import { useAppStore } from '@panova/framework/stores/app'
import { toast } from '@panova/ui/lib/toast'
import { useConfirmDialog } from '@vueuse/core'
import { computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'

/** 资料卡片向页面公开的未保存状态和放弃修改操作 */
export interface ProfileEditableSurface {
  isDirty: boolean | { value: boolean }
  requestCancel: () => void
}

/**
 * 兼容组件公开值中的裸布尔与 Ref
 * @param value 卡片暴露的未保存状态
 */
function toBoolean(value: unknown): boolean {
  if (value == null)
    return false
  if (typeof value === 'boolean')
    return value
  if (typeof value === 'object' && 'value' in value)
    return Boolean(value.value)
  return Boolean(value)
}

/**
 * 管理个人资料的重置偏好、未保存提示和离开保护；切换个人中心页面和离开路由共用同一个确认弹窗
 * @param basicSurface 基础资料卡片
 */
export function useProfileLeaveGuard(basicSurface: Ref<Nullable<ComponentPublicInstance & ProfileEditableSurface>>) {
  const { t } = useI18n()

  /** 个人偏好由应用状态统一保存和重置 */
  const appStore = useAppStore()

  /** 离开确认弹层与等待中的离开决定 */
  const leave = useConfirmDialog()

  /** 资料卡片有未保存修改时阻止离开 */
  const isAnyDirty = computed(() => toBoolean(basicSurface.value?.isDirty))

  /** 恢复个人偏好默认值，失败时提示用户 */
  async function handleResetPreferences() {
    const succeeded = await appStore.resetPreferences()

    if (!succeeded)
      toast.error(t('http.operationFailed'))
  }

  /**
   * 有未保存修改时先询问；没有修改时直接放行
   *
   * @returns 用户允许离开时为 true
   */
  async function confirmLeave(): Promise<boolean> {
    if (!isAnyDirty.value)
      return true

    const { isCanceled } = await leave.reveal()

    return !isCanceled
  }

  /** 留在页面 */
  function handleDirtyStay() {
    leave.cancel()
  }

  /** 放弃修改并允许离开 */
  function handleDirtyDiscard() {
    basicSurface.value?.requestCancel()
    leave.confirm()
  }

  /**
   * 页面关闭前提示尚未保存的资料
   * @param event 关闭页面前的浏览器事件
   */
  function handleBeforeUnload(event: BeforeUnloadEvent) {
    if (!isAnyDirty.value)
      return
    event.preventDefault()
    event.returnValue = ''
  }

  onBeforeRouteLeave(() => confirmLeave())

  onMounted(() => {
    window.addEventListener('beforeunload', handleBeforeUnload)
  })

  onUnmounted(() => {
    window.removeEventListener('beforeunload', handleBeforeUnload)
  })

  return {
    dirtyLeaveOpen: leave.isRevealed,
    confirmLeave,
    handleResetPreferences,
    handleDirtyStay,
    handleDirtyDiscard,
  }
}
