import type { Component } from 'vue'
import { Monitor, Moon, Sun } from '@lucide/vue'
import { APP_SIZE_CLASSES, COLOR_SCHEME_CLASSES, getAppSize, getColorScheme } from '@panova/framework/constants/theme'
import { isFontFamily } from '@panova/framework/constants/typography'
import { useAppStore } from '@panova/framework/stores/app'
import { usePreferredDark } from '@vueuse/core'
import { computed, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 移除同组旧样式，再加上当前选中的样式
 * @param remove 同组的全部候选类名，逐个移除
 * @param add 要应用的当前类名
 */
function setHtmlClass(remove: string[], add: string) {
  const el = document.documentElement

  remove.forEach(c => el.classList.remove(c))
  el.classList.add(add)
}

/**
 * 当前是否深色主题：跟随系统时看系统偏好，否则按用户选择的浅色 / 深色
 * 主题应用、页面水印、色块选择器都据此切换深浅，判定逻辑只此一处
 *
 * @param themeMode 可选的模式来源；系统设置使用草稿值预览
 * @returns 深色标记
 */
export function useIsDark(themeMode?: () => App.ThemeMode) {
  /** 当前保存的主题偏好 */
  const appStore = useAppStore()

  /** 操作系统的深色偏好，系统主题模式下采用 */
  const prefersDark = usePreferredDark()

  return computed(() => {
    const mode = themeMode?.() ?? appStore.settings.themeMode

    if (mode === 'system') {
      return prefersDark.value
    }
    return mode === 'dark'
  })
}

/**
 * 当前外观的标识：深浅色、配色、色弱和尺寸任一变化都会改变
 * iframe 等无法继承页面样式的内容，据此在切换主题后重新读取主题变量
 * @returns 外观标识
 */
export function useThemeSignature() {
  /** 当前外观设置 */
  const appStore = useAppStore()

  /** 实际明暗状态 */
  const isDark = useIsDark()

  return computed(() => [
    isDark.value,
    appStore.settings.colorScheme,
    appStore.settings.colorWeak,
    appStore.settings.appSize,
    appStore.settings.fontFamily,
    appStore.settings.fontWeightMode,
  ].join('|'))
}

/**
 * 当前界面尺寸对应的根字号，即 1rem 的像素值
 * 虚拟滚动这类只能用像素估算的地方据此把 rem 换算成 px，随界面尺寸偏好一起变化
 * @returns 根字号像素值
 */
export function useRootFontSize() {
  /** 当前界面尺寸偏好 */
  const appStore = useAppStore()

  return computed(() => getAppSize(appStore.settings.appSize).px)
}

/**
 * 读取和切换主题模式，供用户菜单、登录页等主题切换入口使用；只读写偏好，不改页面样式
 * @returns 当前主题模式、候选项、当前图标和切换方法
 */
export function useThemeMode() {
  /** 当前外观设置及其更新能力 */
  const appStore = useAppStore()

  const { t } = useI18n()

  /** 当前主题模式（浅色、深色或跟随系统） */
  const themeMode = computed(() => appStore.settings.themeMode)

  /** 主题模式选项（浅色 / 深色 / 跟随系统），紧凑下拉据此渲染选项与勾选态 */
  const themeItems = computed<{ value: App.ThemeMode, label: string, icon: Component }[]>(() => [
    {
      value: 'light',
      label: t('theme.light'),
      icon: Sun,
    },
    {
      value: 'dark',
      label: t('theme.dark'),
      icon: Moon,
    },
    {
      value: 'system',
      label: t('theme.system'),
      icon: Monitor,
    },
  ])

  /** 当前模式对应的图标 */
  const currentThemeIcon = computed(
    () => themeItems.value.find(item => item.value === themeMode.value)?.icon ?? Monitor,
  )

  /**
   * 设置主题模式
   *
   * @param mode 设置主题模式时选择的模式
   */
  function setThemeMode(mode: App.ThemeMode) {
    appStore.updateSettings('themeMode', mode)
  }

  return {
    themeMode,
    themeItems,
    currentThemeIcon,
    setThemeMode,
  }
}

/**
 * 应用页面外观，仅在 App.vue 调用一次，避免重复注册侦听器
 *
 * @returns 实际明暗状态
 */
export function useTheme() {
  /** 当前外观设置 */
  const appStore = useAppStore()

  /** 当前配色方案标识 */
  const colorScheme = computed(() => appStore.settings.colorScheme)

  /** 结合用户设置和系统偏好的实际明暗状态 */
  const isDark = useIsDark()

  // 深浅色通过 <html> 上的 dark 类切换
  watchEffect(() => {
    document.documentElement.classList.toggle('dark', isDark.value)
  })

  // 配色、灰度与色弱覆盖根节点，包含传送到 body 的弹层和通知
  watchEffect(() => {
    setHtmlClass(COLOR_SCHEME_CLASSES, `scheme-${getColorScheme(appStore.settings.colorScheme).preset}`)
    document.documentElement.classList.toggle('grayscale-mode', appStore.settings.grayscale)
    document.documentElement.classList.toggle('color-weak', appStore.settings.colorWeak)
  })

  // 手机浏览器按 theme-color 给状态栏着色，深浅或配色切换后改成当前的页面底色；首屏取值写在 index.html
  watch([isDark, colorScheme], () => {
    // 当前主题的页面底色，由上面切换的类名决定
    const color = getComputedStyle(document.documentElement).getPropertyValue('--background').trim()

    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute('content', color))
  }, { immediate: true })

  // 每次只保留当前界面尺寸
  watchEffect(() => {
    setHtmlClass(APP_SIZE_CLASSES, `size-${appStore.settings.appSize}`)
  })

  // 字体变量覆盖根节点，弹层和图表一起继承；同步更新后再生成消息 iframe 的样式
  watchEffect(() => {
    const root = document.documentElement

    const family = appStore.settings.fontFamily

    if (family !== 'system' && isFontFamily(family))
      root.style.setProperty('--app-font-family', `"${family}", var(--font-system)`)
    else
      root.style.removeProperty('--app-font-family')

    root.dataset.fontWeightMode = appStore.settings.fontWeightMode === 'heavier'
      ? 'heavier'
      : 'standard'
  }, { flush: 'sync' })

  // 圆角大小通过 CSS 变量应用到整个页面
  watchEffect(() => {
    document.documentElement.style.setProperty('--radius', `${appStore.settings.radius}rem`)
  })

  return {
    isDark,
  }
}
