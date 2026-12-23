import type { BlindWatermark, Watermark, WatermarkOptions } from 'watermark-js-plus'
import { useIsDark } from '@panova/framework/composables/useTheme'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { getUserDisplayName } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { useDateFormat, useIntervalFn, useNow } from '@vueuse/core'
import { computed, onUnmounted, watch } from 'vue'

/** 水印库基础配置，具体实例按显示模式补齐 */
type BaseWatermarkOptions = Partial<WatermarkOptions>

/**
 * 创建覆盖视口的 absolute 水印层，避免 iOS Safari 按 fixed 图层错误设置浏览器栏颜色
 *
 * @returns 已插入 body 的挂载层
 */
function createWatermarkHost(): HTMLElement {
  const host = document.createElement('div')

  host.className = 'pointer-events-none absolute inset-0 z-[2147483647]'
  host.setAttribute('aria-hidden', 'true')
  document.body.append(host)
  return host
}

/**
 * 管理全屏水印；设置、用户信息或深浅色变化后会自动更新
 * @returns 手动重建和销毁水印的方法
 */
export function useWatermark() {
  // 水印内容同时依赖主题深浅、当前用户和当前上下文的系统设置
  const authStore = useAuthStore()

  /** 水印内容、展示模式与启用策略 */
  const systemSettingStore = useSystemSettingStore()

  /** 当前明暗主题，用于选择水印颜色 */
  const isDark = useIsDark()

  // 每秒更新时间，仅在水印文字变化时重建，卸载后自动停止
  const now = useNow({
    scheduler: update => useIntervalFn(update, 1000),
  })

  /** 按当前用户时区格式化的水印时间 */
  const formattedTime = useDateFormat(
    now,
    computed(() => systemSettingStore.watermark.timeFormat),
  )

  // 当前水印实例；重建前先销毁，避免页面上叠加多层水印
  let instance: Nullable<Watermark | BlindWatermark> = null
  let rebuildRequested = false
  let rebuildTask: Nullable<Promise<void>> = null
  let disposed = false
  let instanceGeneration = 0
  let host: Nullable<HTMLElement> = null

  // 水印与其他身份展示一致，依次取姓名、昵称、账号的第一个非空值
  const displayName = computed(() => getUserDisplayName(authStore.userProfile))

  /** 水印需要展示的当前登录账号 */
  const displayAccount = computed(() => authStore.userProfile?.account ?? '')

  // 当前租户直接来自 me/context，代入身份和普通租户登录不再分散到两个接口读取
  const currentTenantName = computed(() => authStore.workspace?.tenant?.name ?? '')

  // 组装水印每一行文字：身份行（姓名 / 账号 / 租户）加可选的时间行
  const contentLines = computed(() => {
    const { showName, showAccount, showTenant, showTime } = systemSettingStore.watermark

    const lines: string[] = []

    const name = showName ? displayName.value : ''

    const account = showAccount ? displayAccount.value : ''

    // 显示名回退为账号时不重复拼接，其他情况保留原有身份格式
    const identity = isPresent(name) && isPresent(account) && name !== account
      ? `${name}(${account})`
      : isPresent(name)
        ? name
        : account

    const tenant = showTenant ? currentTenantName.value : ''

    // 有租户名时用 @ 连接身份；身份为空则单独展示租户名
    const firstLine = isPresent(tenant)
      ? (isPresent(identity)
          ? `${identity}@${tenant}`
          : tenant)
      : identity

    if (isPresent(firstLine)) {
      lines.push(firstLine)
    }

    if (showTime) {
      lines.push(formattedTime.value)
    }

    return lines
  })

  /** 销毁当前水印实例，已经发出但还没回来的创建任务结果不要再用 */
  function destroyInstance() {
    instanceGeneration += 1
    if (instance) {
      instance.destroy()
      instance = null
    }
  }

  /** 执行一次水印重建；未开启显示或没有可用内容时只销毁不再创建 */
  async function rebuildInstance() {
    // 1. 销毁旧实例；水印未启用或没有内容时停止重建
    destroyInstance()

    const { enabled, mode } = systemSettingStore.watermark

    if (!enabled || contentLines.value.length === 0) {
      return
    }

    // 2. 根据当前内容、主题和水印模式创建新实例，固定格子尺寸以避免位置跳动
    const lines = contentLines.value

    const isMultiLine = lines.length > 1

    // 明水印颜色跟随主题切换
    // 透明度直接写入 rgba 通道：浅色背景调低透明度，深色背景略微调高
    const fontColor = isDark.value ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)'

    const isBlind = mode === 'blind'

    // 固定每个水印格子的宽高，切换显示内容时位置不会跳动
    const baseOptions: BaseWatermarkOptions = {
      contentType: isMultiLine ? 'multi-line-text' : 'text',
      content: lines.join('\n'),
      rotate: 22,
      width: 220,
      height: 140,
      layout: 'grid',
      gridLayoutOptions: {
        rows: 2,
        cols: 2,
        gap: [20, 20],
        matrix: [
          [1, 0],
          [0, 1],
        ],
      },
      fontSize: '13px',
      fontColor,
      lineHeight: 26,
      mutationObserve: true,
      parent: host ??= createWatermarkHost(),
    }

    // 创建时的水印版本，后续重建后本次结果即失效
    const generation = instanceGeneration

    // 水印库只在开启水印时才下载，未开启的部署首屏不带这部分代码
    const { BlindWatermark, Watermark } = await import('watermark-js-plus')

    if (disposed || generation !== instanceGeneration)
      return

    // 暗水印使用 BlindWatermark，肉眼几乎不可见
    // 明水印的透明度已写入 fontColor，globalAlpha 保持 1，避免重复变淡
    const nextInstance = isBlind
      ? new BlindWatermark(baseOptions)
      : new Watermark({ ...baseOptions, globalAlpha: 1 })

    // 3. 等待异步创建完成，组件已卸载或实例已被替换时清理生成的节点
    instance = nextInstance
    await nextInstance.create()

    if (disposed || instance !== nextInstance || generation !== instanceGeneration) {
      nextInstance.destroy()
    }
  }

  /** 串行处理合并后的水印重建请求 */
  async function processRebuildRequests(): Promise<void> {
    while (rebuildRequested) {
      if (disposed) {
        break
      }
      rebuildRequested = false
      try {
        // oxlint-disable-next-line no-await-in-loop -- 水印实例必须按请求顺序重建
        await rebuildInstance()
      }
      catch (error) {
        // 新请求已到达时继续重建，否则把错误交给调用方
        if (!rebuildRequested || disposed) {
          throw error
        }
      }
    }
  }

  /** 响应式监听触发的重建不能让异步异常变成未处理 Promise */
  function requestInstanceRebuild() {
    void createInstance().catch((error: unknown) => {
      if (!disposed) {
        console.error('[水印] 重建页面水印失败：', error)
      }
    })
  }

  /** 串行合并重建请求，避免异步 create() 并发留下无法销毁的水印 */
  function createInstance(): Promise<void> {
    rebuildRequested = true
    if (rebuildTask) {
      return rebuildTask
    }

    const task = processRebuildRequests().finally(() => {
      if (rebuildTask === task) {
        rebuildTask = null
      }
    })

    rebuildTask = task
    return task
  }

  // 设置、用户或主题变化时更新水印；页面首次打开时也立即创建
  watch(
    [
      () => systemSettingStore.watermark.enabled,
      () => systemSettingStore.watermark.mode,
      () => systemSettingStore.watermark.showName,
      () => systemSettingStore.watermark.showAccount,
      () => systemSettingStore.watermark.showTenant,
      () => systemSettingStore.watermark.showTime,
      () => systemSettingStore.watermark.timeFormat,
      displayName,
      displayAccount,
      currentTenantName,
      isDark,
    ],
    requestInstanceRebuild,
    { immediate: true },
  )

  // 只有水印里显示时间时，才跟随时间文字变化重建水印
  watch(formattedTime, () => {
    const { enabled, showTime } = systemSettingStore.watermark

    if (enabled && showTime) {
      requestInstanceRebuild()
    }
  })

  onUnmounted(() => {
    disposed = true
    rebuildRequested = false
    destroyInstance()
    host?.remove()
    host = null
  })

  return { createInstance, destroyInstance }
}
