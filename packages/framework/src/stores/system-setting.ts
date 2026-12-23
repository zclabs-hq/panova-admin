import type {
  PasswordRuleResult,
  RuntimeSettingResult,
  SystemAppearanceSettingResult,
  WatermarkSettingResult,
} from '@panova/framework/service/api'
import { appEnv } from '@panova/framework/config/env'
import { defu } from 'defu'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/** 运行时设置缺失或读取失败时使用的构建期应用标题与版权默认配置 */
const DEFAULT_APPEARANCE: SystemAppearanceSettingResult = {
  systemTitle: appEnv.VITE_APP_TITLE,
  copyrightText: '',
  showCopyright: true,
}

/** 水印默认关闭配置，避免接口异常时意外覆盖应用页面 */
const DEFAULT_WATERMARK: WatermarkSettingResult = {
  enabled: false,
  mode: 'visible',
  showName: true,
  showAccount: false,
  showTenant: true,
  showTime: true,
  timeFormat: 'YYYY-MM-DD',
}

/** 运行时设置缺省时使用的改密校验规则，与后端默认策略一致，保证设置尚未下发时改密表单仍能校验 */
const DEFAULT_PASSWORD_RULE: PasswordRuleResult = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSymbol: false,
}

/** 运行时设置缺失时的任务面板天数，与后端导入导出设置的默认值一致 */
const DEFAULT_TASK_LIST_DAYS = 30

/** 未读取到运行时设置时采用的单次导出单据数上限，与后端默认值一致 */
const DEFAULT_MAX_EXPORT_DOCUMENTS = 10000

/** 缓存当前登录身份下生效的系统设置，供布局组件和公共功能使用 */
export const useSystemSettingStore = defineStore('system-setting', () => {
  /** `me/context` 返回的外观、水印和密码修改规则 */
  const settings = ref<Nullable<RuntimeSettingResult>>(null)

  /** 当前身份有效的系统外观配置，后端省略的字段沿用前端默认值 */
  const systemAppearance = computed<SystemAppearanceSettingResult>(() => (
    defu(settings.value?.systemAppearance, DEFAULT_APPEARANCE)
  ))

  /** 当前身份有效的水印配置，未加载时采用默认值 */
  const watermark = computed<WatermarkSettingResult>(() => (
    defu(settings.value?.watermark, DEFAULT_WATERMARK)
  ))

  /** 当前身份有效的密码规则，未加载时采用默认值 */
  const passwordRule = computed<PasswordRuleResult>(() => (
    defu(settings.value?.passwordRule, DEFAULT_PASSWORD_RULE)
  ))

  /** 任务面板列出最近多少天创建的已结束任务，未加载或取值无效时用默认天数 */
  const taskListDays = computed(() => {
    const days = settings.value?.taskListDays

    return typeof days === 'number' && days > 0
      ? days
      : DEFAULT_TASK_LIST_DAYS
  })

  /** 单次导出单据数上限，未加载或取值无效时使用默认值 */
  const maxExportDocuments = computed(() => {
    const limit = settings.value?.maxExportDocuments

    return typeof limit === 'number' && limit > 0
      ? limit
      : DEFAULT_MAX_EXPORT_DOCUMENTS
  })

  /**
   * 写入用户上下文返回的运行时设置；传入 null 时回退内置默认值
   * @param view 服务端返回的当前身份运行时设置视图
   */
  function setSettings(view: Nullable<RuntimeSettingResult>): void {
    settings.value = view
  }

  /** 清除上一个登录上下文留下的设置 */
  function reset(): void {
    settings.value = null
  }

  return {
    settings,
    systemAppearance,
    watermark,
    passwordRule,
    taskListDays,
    maxExportDocuments,
    setSettings,
    reset,
  }
})
