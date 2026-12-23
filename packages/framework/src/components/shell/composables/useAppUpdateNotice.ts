import type { ToastOptions } from '@panova/ui/lib/toast'
import { HOUR_MS } from '@panova/framework/constants/timing'
import { t } from '@panova/framework/locales'
import { toast } from '@panova/ui/lib/toast'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { isObject } from '@panova/utils/object'
import { createSharedComposable, useEventListener, useFetch, useIntervalFn } from '@vueuse/core'
import { markRaw, onMounted, onScopeDispose } from 'vue'
import AppUpdateNotice from '../components/announcement/AppUpdateNotice.vue'

/** 新版本提示固定使用同一个 ID，出现更新的构建时直接替换 */
const NOTICE_ID = 'app-update-notice'

/** 线上 `version.json` 中的构建信息 */
interface AppBuild {
  buildId: string
  /** 与当前版本号相同时省略 */
  version?: string
}

/**
 * 应用和头像菜单共用更新检查，避免重复注册定时器
 * @returns 头像菜单的手动检查方法
 */
export const useAppUpdateNotice = createSharedComposable(() => {
  const { data, execute, abort } = useFetch(
    `${import.meta.env.BASE_URL}version.json`,
    { cache: 'no-store' },
    { immediate: false, timeout: 10_000 },
  ).json<unknown>()

  const guard = useRaceGuard()

  /** 已提示过的构建，自动检查不再重复提示 */
  const notifiedBuildIds = new Set<string>()

  /** 手动检查的提示，再次检查时先关闭，避免消息堆叠 */
  let checkId: ToastOptions['id']

  /**
   * 读取线上构建信息，请求被新的检查取代时不再回调
   * @param onResult 处理读取结果，请求失败或内容无效时参数为空
   */
  function fetchBuild(onResult: (build?: AppBuild) => void) {
    return guard.run(async (isStale) => {
      const response = await execute()

      if (isStale())
        return

      const payload = response && isObject(data.value)
        ? data.value
        : undefined

      const buildId = payload?.buildId

      const version = payload?.version

      if (typeof buildId !== 'string' || !buildId.trim())
        return onResult()

      onResult({
        buildId,
        version: typeof version === 'string' && version !== __APP_VERSION__
          ? version
          : undefined,
      })
    })
  }

  /**
   * 在右下角显示新版本提示
   * @param build 线上构建信息
   */
  function notify(build: AppBuild) {
    notifiedBuildIds.add(build.buildId)
    toast.custom(markRaw(AppUpdateNotice), {
      id: NOTICE_ID,
      position: 'bottom-right',
      duration: Number.POSITIVE_INFINITY,
      class: 'max-w-full rounded-lg',
      componentProps: { version: build.version },
    })
  }

  /** 页面在前台时静默检查，每个新构建只提示一次 */
  function checkAutomatically() {
    if (document.hidden || guard.loading.value)
      return

    return fetchBuild((build) => {
      if (build?.buildId === __APP_BUILD_ID__)
        toast.dismiss(NOTICE_ID)
      else if (build && !notifiedBuildIds.has(build.buildId))
        notify(build)
    })
  }

  /** 头像菜单中手动检查，总会反馈结果，点过“稍后”的版本也会再次提示 */
  function checkManually() {
    if (checkId !== undefined)
      toast.dismiss(checkId)

    const id = checkId = toast.loading(t('shell.appUpdate.checking'), { closeButton: false })

    return fetchBuild((build) => {
      if (!build) {
        toast.error(t('shell.appUpdate.failed'), { id })
      }
      else if (build.buildId === __APP_BUILD_ID__) {
        toast.dismiss(NOTICE_ID)
        toast.success(t('shell.appUpdate.latest'), { id })
      }
      else {
        toast.dismiss(id)
        notify(build)
      }
    })
  }

  if (import.meta.env.PROD) {
    onMounted(checkAutomatically)
    useEventListener(document, 'visibilitychange', checkAutomatically)
    useIntervalFn(checkAutomatically, HOUR_MS)
  }

  onScopeDispose(() => {
    guard.invalidate()
    abort()
    if (checkId !== undefined)
      toast.dismiss(checkId)
  })

  return { checkManually }
})
