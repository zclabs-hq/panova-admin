import type { MySignatureResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { fetchMySignature, fetchMySignatureImage, fetchMySignatureRemove, fetchMySignatureSave } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useObjectUrl } from '@vueuse/core'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SIGNATURE_PERMISSION } from '../shared'

/**
 * 个人中心的我的签名：第一次进入审批设置时读取签名和图片，保存或删除后就地更新
 *
 * @param active 审批设置页面是否正在显示
 * @returns 签名、图片地址、加载与提交状态，以及签写弹窗和删除操作
 */
export function useProfileSignature(active: Readonly<Ref<boolean>>) {
  const { t } = useI18n()

  /** 判断是否有签名权限 */
  const authStore = useAuthStore()

  /** 当前签名信息；未设置签名时 fileId 为空，仍保留账号版本号 */
  const signature = shallowRef<Nullable<MySignatureResult>>(null)

  /** 当前是否已保存手写签名 */
  const hasSignature = computed(() => Boolean(signature.value?.fileId))

  /** 当前签名的图片 */
  const image = shallowRef<Nullable<Blob>>(null)

  /** 图片的临时地址，图片替换或页面卸载时自动释放 */
  const imageUrl = useObjectUrl(image)

  /** 读取签名的加载状态，保存后重新读取时丢弃旧结果 */
  const { loading, run } = useRaceGuard()

  /** 签写弹窗的开关 */
  const { state: dialogOpen, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 保存签名的提交状态 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 当前用户能否查看和维护签名 */
  const canManage = computed(() => authStore.hasPerm(SIGNATURE_PERMISSION))

  /** 已读取过一次，之后切回页面不再重复请求 */
  let loaded = false

  /** 读取签名，有签名时再取图片 */
  async function reload() {
    await run(async (isStale) => {
      const current = await fetchMySignature()

      const blob = current.fileId
        ? await fetchMySignatureImage()
        : null

      if (isStale())
        return
      signature.value = current
      image.value = blob
    })
  }

  /**
   * 上传新写的签名，成功后关闭弹窗并显示新签名
   *
   * @param blob 透明底 PNG 图片
   */
  async function handleSave(blob: Blob) {
    if (saving.value)
      return

    startSaving()
    try {
      signature.value = await fetchMySignatureSave(blob, signature.value?.version)
      image.value = blob
      hideDialog()
      toast.success(t('page.profile.signature.saved'))
    }
    finally {
      stopSaving()
    }
  }

  /**
   * 删除当前签名，供气泡确认调用；失败时保留气泡
   *
   * @returns 删除成功时为 true
   */
  async function handleRemove(): Promise<boolean> {
    signature.value = await fetchMySignatureRemove(signature.value?.version)
    image.value = null
    toast.success(t('page.profile.signature.removed'))
    return true
  }

  // 第一次进入审批设置时再读取，没有权限的用户不发请求
  watch(active, (visible) => {
    if (!visible || loaded || !canManage.value)
      return
    loaded = true
    void reload()
  }, { immediate: true })

  return {
    signature,
    hasSignature,
    imageUrl,
    loading,
    canManage,
    dialogOpen,
    handleOpenDialog: showDialog,
    handleCloseDialog: hideDialog,
    saving,
    handleSave,
    handleRemove,
  }
}

export type UseProfileSignatureReturn = ReturnType<typeof useProfileSignature>
