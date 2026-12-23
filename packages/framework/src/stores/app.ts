import { DEFAULT_COLOR_SCHEME } from '@panova/framework/constants/theme'
import { DEFAULT_TIME_ZONE, setActiveTimeZone } from '@panova/framework/lib/time-zone'
import i18n, { INITIAL_LOCALE, loadLocaleMessages, persistLocale, t } from '@panova/framework/locales'
import { fetchResetCurrentUserPreferences, fetchUpdateCurrentUserPreferences } from '@panova/framework/service/api'
import { peekAuthRequestRevision } from '@panova/framework/service/auth-request-revision'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { watchDebounced } from '@vueuse/core'
import { isCancel } from 'axios'
import { klona } from 'klona/json'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/** 外观类偏好；时区不经过即时上传 */
type AppearanceSettingKey = Exclude<keyof App.AppSettings, 'timeZone'>

/**
 * 判断任务入队后登录身份是否变化，普通偏好保存和恢复默认不会更新身份版本
 *
 * @param identityRevision 任务入队时的身份版本
 * @returns 身份版本未变时返回 true
 */
function isSameIdentity(identityRevision: number): boolean {
  return peekAuthRequestRevision() === identityRevision
}

/** 偏好字段清单，diff 与补丁应用都按此遍历 */
const SETTING_KEYS: AppearanceSettingKey[] = [
  'themeMode',
  'colorScheme',
  'grayscale',
  'colorWeak',
  'appSize',
  'fontFamily',
  'fontWeightMode',
  'radius',
  'layout',
  'navMode',
  'headerFullWidth',
  'sidebarWidth',
  'sidebarDark',
  'headerDark',
  'locale',
  'searchVisible',
  'multiTabVisible',
  'multiTabDraggable',
  'multiTabMiddleClose',
  'multiTabMode',
  'multiTabGrouped',
  'multiTabNumbered',
]

/** 登录前的初始渲染值，语言沿用浏览器选择，登录后使用后端生效偏好 */
const INITIAL_SETTINGS: App.AppSettings = {
  themeMode: 'light',
  colorScheme: DEFAULT_COLOR_SCHEME,
  grayscale: false,
  colorWeak: false,
  appSize: 'md',
  fontFamily: 'system',
  fontWeightMode: 'standard',
  radius: 0.625,
  layout: 'floating',
  navMode: 'side-single',
  headerFullWidth: false,
  sidebarWidth: 15.5,
  sidebarDark: true,
  headerDark: false,
  locale: INITIAL_LOCALE,
  searchVisible: true,
  multiTabVisible: true,
  multiTabDraggable: false,
  multiTabMiddleClose: false,
  multiTabMode: 'button',
  multiTabGrouped: false,
  multiTabNumbered: false,
  timeZone: DEFAULT_TIME_ZONE,
}

/**
 * 逐项复制设置值；用泛型把键和值绑在同一个类型参数上，不需要类型断言
 *
 * @param target 收集结果的设置对象
 * @param source 提供取值的设置对象
 * @param key 要复制的设置项
 */
function copySetting<K extends keyof App.AppSettings>(
  target: Partial<App.AppSettings>,
  source: Partial<App.AppSettings>,
  key: K,
) {
  const value = source[key]

  if (value !== undefined)
    target[key] = value
}

/** 最近一次要求切换到的语言；连续切换时只应用最后一次，先发后到的加载结果不覆盖 */
let requestedLocale: Nullable<App.AppLocale> = null

/**
 * 同步 i18n 和浏览器语言缓存；设置值由各调用入口按对应操作更新
 * 语言文案按需加载，加载完成后再切换，界面不会出现文案 key
 *
 * @param locale 需要同步到国际化实例和浏览器缓存的语言
 */
async function applyLocale(locale: App.AppLocale) {
  requestedLocale = locale
  persistLocale(locale)
  await loadLocaleMessages(locale)
  if (requestedLocale === locale)
    i18n.global.locale.value = locale
}

/**
 * 找出重置请求发出之后新改过的外观字段；时区不参加这次合并
 *
 * @param current 当前本地偏好
 * @param baseline 调用恢复默认时的本地偏好
 * @returns 只含较新外观字段的补丁
 */
function appearanceDiff(current: App.AppSettings, baseline: App.AppSettings): Partial<App.AppSettings> {
  const diff: Partial<App.AppSettings> = {}

  for (const key of SETTING_KEYS) {
    if (current[key] !== baseline[key])
      copySetting(diff, current, key)
  }
  return diff
}

/** 管理应用设置、面板开关和语言，并把登录用户的偏好变更同步到后端 */
export const useAppStore = defineStore('app', () => {
  /** 当前生效偏好；登录后由 `applyServerPreferences` 用后端生效值替换本地设置 */
  const settings = ref<App.AppSettings>(klona(INITIAL_SETTINGS))

  /**
   * 服务端已确认的偏好快照；null 表示未登录或尚未同步，此时不向后端发请求
   * 上传只发相对这份已确认值的差异字段，避免把继承来的租户/平台默认值固化成个人改过的项
   */
  const syncedSnapshot = ref<Nullable<App.AppSettings>>(null)

  // 同一时刻至多一个上传请求；上传期间的新改动合并到下一次上传
  let flushInFlight = false
  let flushPending = false
  let flushRetryTimer: Nullable<ReturnType<typeof setTimeout>> = null
  let preferenceSyncGeneration = 0
  let preferenceTail = new Promise<unknown>((complete) => {
    complete(undefined)
  })

  /**
   * 把偏好写入排成一队；时区保存、外观上传和恢复默认共用这一队
   * 身份版本在入队时固定，排队期间换了账号，任务在发请求前就停掉
   *
   * @param task 真正发请求的函数，参数是入队时的身份版本
   * @returns 该任务的结果
   */
  function enqueuePreferenceTask<T>(task: (identityRevision: number) => Promise<T>): Promise<T> {
    const identityRevision = peekAuthRequestRevision()

    // 接在上一轮偏好提交之后的任务，失败也不阻断后续写入
    const run = preferenceTail.then(() => task(identityRevision), () => task(identityRevision))

    preferenceTail = run.then(() => undefined, () => undefined)
    return run
  }

  /** 作废旧会话未完成的保存和延迟重试，避免切换账号后把偏好写入新账号 */
  function invalidatePreferenceSync() {
    preferenceSyncGeneration += 1
    flushPending = false
    if (flushRetryTimer !== null) {
      clearTimeout(flushRetryTimer)
      flushRetryTimer = null
    }
  }

  /**
   * 计算当前设置相对服务端快照的差异字段
   *
   * @returns 仅含变更字段的对象；尚未同步或没有变更时返回空对象
   */
  function diffFromSnapshot(): Partial<App.AppSettings> {
    const diff: Partial<App.AppSettings> = {}

    if (!syncedSnapshot.value)
      return diff

    for (const key of SETTING_KEYS) {
      if (settings.value[key] !== syncedSnapshot.value[key])
        copySetting(diff, settings.value, key)
    }
    return diff
  }

  /**
   * 应用后端下发的生效偏好（登录、保存、重置后调用）
   * 覆盖本地值，并把已确认值改成同一份；后面比较没有差异，不会马上再上传
   *
   * @param prefs 后端返回的生效偏好
   */
  function applyServerPreferences(prefs: App.AppSettings) {
    invalidatePreferenceSync()
    Object.assign(settings.value, klona(prefs))
    syncedSnapshot.value = klona(prefs)
    void applyLocale(prefs.locale)
    setActiveTimeZone(prefs.timeZone)
  }

  /** 退出登录时停止偏好同步，并把时区恢复为上海，避免下一个账号沿用上一个时区 */
  function clearPreferenceSync() {
    invalidatePreferenceSync()
    syncedSnapshot.value = null
    setActiveTimeZone(DEFAULT_TIME_ZONE)
  }

  /**
   * 在偏好队列中保存时区，仅更新该字段，保留未提交的外观修改
   * 请求前后核对身份版本，避免旧会话结果覆盖新会话
   *
   * @param timeZone 要保存的地区时区标识，例如 Asia/Shanghai
   * @returns 保存成功时返回 true
   */
  async function saveTimeZone(timeZone: string): Promise<boolean> {
    return enqueuePreferenceTask(async (identityRevision) => {
      if (!isSameIdentity(identityRevision) || !syncedSnapshot.value)
        return false
      try {
        // 服务器合并继承值后返回的有效时区设置
        const effective = await fetchUpdateCurrentUserPreferences({ timeZone })

        if (!isSameIdentity(identityRevision) || !syncedSnapshot.value || !effective?.timeZone)
          return false
        settings.value.timeZone = effective.timeZone
        syncedSnapshot.value.timeZone = effective.timeZone
        setActiveTimeZone(effective.timeZone)
        return true
      }
      catch {
        return false
      }
    })
  }

  /** 串行提交偏好差异，请求前后核对身份版本；失败时保留待同步字段 */
  async function flushPreferences() {
    // 1. 合并重复同步请求；尚未取得后端偏好时不上传本地默认值
    if (flushInFlight) {
      flushPending = true
      return
    }
    if (!syncedSnapshot.value) {
      flushPending = false
      return
    }

    // 2. 按队列顺序上传差异，确认身份未变后才更新已保存快照
    flushInFlight = true
    try {
      await enqueuePreferenceTask(async (identityRevision) => {
        // 本轮偏好同步的版本，重置同步状态后旧任务不再更新快照
        const generation = preferenceSyncGeneration

        let diff = diffFromSnapshot()
        while (Object.keys(diff).length > 0) {
          if (!isSameIdentity(identityRevision) || !syncedSnapshot.value)
            return

          // 快速连点时 settings 可能在请求期间继续变化，先固定本次发送对应的完整状态
          const sentState = klona(settings.value)

          try {
            // oxlint-disable-next-line no-await-in-loop -- 偏好快照必须在每次成功后推进，不能并发提交
            await fetchUpdateCurrentUserPreferences(diff)
          }
          catch (error) {
            // 仅在仍属当前会话且未被取消时提示；保留快照和待同步字段，下次变更或重新登录时重试
            if (
              !isCancel(error)
              && isSameIdentity(identityRevision)
              && generation === preferenceSyncGeneration
              && syncedSnapshot.value
            ) {
              toast.error(t('preferences.saveFailed'), { id: 'preference-sync-error' })
            }
            break
          }
          if (!isSameIdentity(identityRevision) || generation !== preferenceSyncGeneration || !syncedSnapshot.value)
            return
          syncedSnapshot.value = sentState
          diff = diffFromSnapshot()
        }
      })
    }
    finally {
      // 3. 释放执行状态；上传期间又有改动时，延迟发起下一轮同步
      flushInFlight = false
      if (flushPending) {
        flushPending = false
        if (flushRetryTimer === null) {
          flushRetryTimer = setTimeout(() => {
            flushRetryTimer = null
            void flushPreferences()
          }, 500)
        }
      }
    }
  }

  watchDebounced(
    settings,
    () => { void flushPreferences() },
    { deep: true, debounce: 500, maxWait: 2000 },
  )

  /**
   * 更新一项设置；本地即时生效，登录后停止修改一段时间再将差异同步到后端
   *
   * @param key 要修改的应用设置名称
   * @param value 当前输入或选择的值
   */
  function updateSettings<K extends AppearanceSettingKey>(key: K, value: App.AppSettings[K]) {
    settings.value[key] = value
  }

  /**
   * 应用偏好分区组件提交的变更字段；含语言变更时同步切换 `i18n`
   *
   * @param patch 仅包含本次变更字段的对象
   */
  function applyPreferencePatch(patch: Partial<App.AppSettings>) {
    for (const key of SETTING_KEYS)
      copySetting(settings.value, patch, key)

    if (patch.locale !== undefined)
      void applyLocale(patch.locale)
  }

  /**
   * 在偏好队列中清除个人覆盖并恢复默认值，身份变化后丢弃结果，同步未激活时不重置
   *
   * @returns 是否恢复成功；失败时本地值保持不变，由调用方提示
   */
  async function resetPreferences(): Promise<boolean> {
    // 1. 记录重置前的外观值，用于识别请求期间用户继续修改的字段
    if (!syncedSnapshot.value)
      return false

    const appearanceAtReset = klona(settings.value)

    // 2. 与其他偏好保存按顺序执行，发请求前后都确认登录身份没有变化
    return enqueuePreferenceTask(async (identityRevision) => {
      if (!isSameIdentity(identityRevision) || !syncedSnapshot.value)
        return false

      try {
        // 重置后由服务器计算的继承设置
        const effective = await fetchResetCurrentUserPreferences()

        if (!isSameIdentity(identityRevision) || !effective)
          return false

        // 3. 应用重置结果后恢复请求期间的新修改，避免覆盖用户刚编辑的外观
        const newerAppearance = appearanceDiff(settings.value, appearanceAtReset)

        applyServerPreferences(effective)
        applyPreferencePatch(newerAppearance)
        return true
      }
      catch {
        return false
      }
    })
  }

  /** 命令面板（⌘K）是否打开 */
  const {
    state: commandMenuOpen,
    setTrue: openCommandMenu,
    setFalse: closeCommandMenu,
    toggle: toggleCommandMenu,
    setValue: setCommandMenuOpen,
  } = useBoolean()

  /** 当前生效语言，派生自合并后的用户偏好 */
  const locale = computed(() => settings.value.locale)

  /**
   * 切换应用语言，并同步更新 `i18n`；两处必须一起修改
   *
   * @param lang 准备切换到的界面语言
   */
  function setLocale(lang: App.AppLocale) {
    updateSettings('locale', lang)
    void applyLocale(lang)
  }

  return {
    settings,
    updateSettings,
    applyPreferencePatch,
    saveTimeZone,
    resetPreferences,
    applyServerPreferences,
    clearPreferenceSync,
    commandMenuOpen,
    openCommandMenu,
    closeCommandMenu,
    toggleCommandMenu,
    setCommandMenuOpen,
    locale,
    setLocale,
  }
})
