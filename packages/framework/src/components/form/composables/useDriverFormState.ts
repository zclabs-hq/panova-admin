import type { DriverConfigField } from '@panova/framework/lib/form'
import { createDriverConfig } from '@panova/framework/lib/form'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 驱动字段约束 */
export interface DriverFormField extends DriverConfigField {
  /** 是否必填 */
  required: boolean
}

/** 驱动描述约束 */
export interface DriverFormDescriptor<TField extends DriverFormField = DriverFormField> {
  /** 驱动标识 */
  provider: string
  /** 驱动配置字段列表 */
  fields: readonly TField[]
}

/** 驱动配置抽屉表单状态入参 */
export interface UseDriverFormStateOptions<
  TField extends DriverFormField,
  TDriver extends DriverFormDescriptor<TField>,
> {
  /** 抽屉打开状态 */
  open: () => boolean
  /** 关闭抽屉回调 */
  onClose: () => void
  /** 是否处于编辑已有记录状态 */
  editing: () => boolean
  /** 可用驱动列表 */
  drivers: () => readonly (TDriver & DriverFormDescriptor<TField>)[]
  /** 当前选中的驱动标识 */
  provider: () => string
  /** 当前表单中的驱动配置项 */
  config: () => Record<string, string>
  /** 当前勾选清除的密钥字段键 */
  clearedSecrets: () => readonly string[]
  /** 已保存记录包含的密钥字段键 */
  savedSecretKeys: () => readonly string[]
  /** 获取驱动字段的展示名称 */
  fieldLabel: (provider: string, field: NoInfer<TField>) => string
  /** 更新选中的驱动标识 */
  setProvider: (provider: string) => void
  /** 更新整组驱动配置项 */
  setConfig: (config: Record<string, string>) => void
  /** 更新单个驱动配置键的值 */
  setConfigField: (key: string, value: string) => void
  /** 更新勾选清除的密钥字段键列表 */
  setClearedSecrets: (keys: string[]) => void
}

/**
 * 管理文件存储与消息渠道抽屉的驱动切换、延迟默认值补全和密钥状态
 *
 * @param options 表单读取与更新回调
 * @returns 抽屉绑定状态、选中驱动、密钥状态及交互方法
 */
export function useDriverFormState<
  TField extends DriverFormField,
  TDriver extends DriverFormDescriptor<TField>,
>(options: UseDriverFormStateOptions<TField, TDriver>) {
  const { t } = useI18n()

  /** 抽屉开关双向绑定 */
  const sheetOpen = computed({
    get: options.open,
    set: (v) => {
      if (!v) {
        options.onClose()
      }
    },
  })

  /** 当前选中的驱动 */
  const driver = computed(() =>
    options.drivers().find(item => item.provider === options.provider()))

  /** 当前驱动的配置字段列表 */
  const driverFields = computed<readonly TField[]>(() => driver.value?.fields ?? [])

  /**
   * 切换驱动时按新驱动的默认值重置配置项与待清除密钥集合
   *
   * @param provider 新选择的驱动标识
   */
  function handleProviderChange(provider: string): void {
    const matched = options.drivers().find(item => item.provider === provider)

    options.setProvider(provider)
    options.setConfig(createDriverConfig(matched))
    options.setClearedSecrets([])
  }

  // 驱动列表晚于编辑或新建抽屉打开到达时，仅补全缺失的配置项默认值，不覆盖已填写的值
  watch(options.drivers, (drivers) => {
    if (!options.open() || drivers.length === 0) {
      return
    }
    if (!options.editing() && options.provider() === '') {
      const first = drivers[0]

      if (first) {
        handleProviderChange(first.provider)
      }
      return
    }

    const matched = drivers.find(item => item.provider === options.provider())

    if (!matched) {
      return
    }

    const defaults = createDriverConfig(matched)

    const currentConfig = options.config()

    for (const [key, defaultValue] of Object.entries(defaults)) {
      if (currentConfig[key] === undefined) {
        options.setConfigField(key, defaultValue)
      }
    }
  })

  /**
   * 已保存且未勾选清除的密钥，输入留空时继续保留原值
   *
   * @param field 配置项
   * @returns 已保存且未清除时为 true
   */
  function keepsSecret(field: TField): boolean {
    return field.secret && options.editing()
      && options.savedSecretKeys().includes(field.key)
      && !options.clearedSecrets().includes(field.key)
  }

  /**
   * 判断是否允许清除已保存的非必填密钥
   *
   * @param field 配置项
   * @returns 可清除时为 true
   */
  function canClearSecret(field: TField): boolean {
    return field.secret && !field.required && options.editing()
      && options.savedSecretKeys().includes(field.key)
  }

  /**
   * 生成配置项输入占位提示
   *
   * @param field 配置项
   * @returns 占位文案
   */
  function fieldPlaceholder(field: TField): string {
    if (keepsSecret(field)) {
      return t('fields.secretKept')
    }
    return t('fields.inputPlaceholder', {
      label: options.fieldLabel(options.provider(), field),
    })
  }

  /**
   * 勾选或取消清除已保存的可选密钥；勾选时清空已输入的新值，否则后端按新值保存
   *
   * @param key 密钥配置键
   * @param cleared 是否清除
   */
  function handleClearSecret(key: string, cleared: boolean): void {
    const others = options.clearedSecrets().filter(item => item !== key)

    if (cleared) {
      options.setConfigField(key, '')
    }
    options.setClearedSecrets(cleared
      ? [...others, key]
      : others)
  }

  return {
    sheetOpen,
    driver,
    driverFields,
    keepsSecret,
    canClearSecret,
    fieldPlaceholder,
    handleProviderChange,
    handleClearSecret,
  }
}
