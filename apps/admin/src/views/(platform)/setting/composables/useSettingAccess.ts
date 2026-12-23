import type { SettingDefinitionType, SettingGroupType } from '@panova/framework/enums'
import type { SettingAccessResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, SETTING_FIELD_ACCESS } from '@panova/framework/enums'
import { fetchSettingFieldAccessList, fetchSettingFieldAccessSave } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isEnumValue } from '@panova/utils/value'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  settingCategoryLabelKey,
  settingDescKey,
  settingFieldDescKey,
  settingFieldLabelKey,
  settingLabelKey,
} from '@/views/(shared)/setting'

/** 按分类组织的字段访问配置分区 */
export interface SettingAccessCategory {
  category: SettingGroupType
  title: string
  settings: SettingAccessResult[]
}

/** 设置页访问控制的配置 */
export interface UseSettingAccessOptions {
  open: Readonly<Ref<boolean>>
  setOpen: (value: boolean) => void
  onSaved: () => void | Promise<void>
}

/**
 * 平台字段访问策略的加载、筛选和保存流程
 * @param options 弹层状态与保存后的刷新回调
 */
export function useSettingAccess(options: UseSettingAccessOptions) {
  const { t } = useI18n()

  /** 首次读取字段访问策略的加载状态 */
  const { state: loading, setTrue: startLoading, setFalse: stopLoading } = useBoolean()

  /** 保存字段访问草稿的提交状态 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 服务端字段访问配置及当前编辑草稿 */
  const settings = ref<SettingAccessResult[]>([])

  /** 只用于筛选展示的搜索词 */
  const keyword = ref('')

  /** 字段访问级别的下拉选项 */
  const accessOptions = useDict(DICT_TYPE.SETTING_FIELD_ACCESS).options

  /**
   * 返回设置分类的本地化名称
   * @param category 设置分类编码
   */
  function categoryLabel(category: SettingGroupType): string {
    return t(settingCategoryLabelKey(category))
  }

  /**
   * 返回设置组的本地化名称
   * @param settingKey 设置组编码
   */
  function settingLabel(settingKey: SettingDefinitionType): string {
    return t(settingLabelKey(settingKey))
  }

  /**
   * 返回设置组的本地化说明
   * @param settingKey 设置组编码
   */
  function settingDescription(settingKey: SettingDefinitionType): string {
    return t(settingDescKey(settingKey))
  }

  /**
   * 返回设置字段的本地化名称
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldLabel(settingKey: SettingDefinitionType, fieldKey: string): string {
    return t(settingFieldLabelKey(settingKey, fieldKey))
  }

  /**
   * 返回设置字段的本地化说明
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldDescription(settingKey: SettingDefinitionType, fieldKey: string): string {
    return t(settingFieldDescKey(settingKey, fieldKey))
  }

  /** 按后端 settingGroup 字段聚合设置组 */
  const categories = computed<SettingAccessCategory[]>(() => {
    const grouped = new Map<SettingGroupType, SettingAccessCategory>()

    for (const setting of settings.value) {
      const category = grouped.get(setting.settingGroup)

      if (category) {
        category.settings.push(setting)
      }
      else {
        grouped.set(setting.settingGroup, {
          category: setting.settingGroup,
          title: categoryLabel(setting.settingGroup),
          settings: [setting],
        })
      }
    }
    return [
      ...grouped.values(),
    ]
  })

  /** 只过滤展示结果，保留原始字段引用以继续编辑同一份草稿 */
  const filteredCategories = computed<SettingAccessCategory[]>(() => {
    const normalizedKeyword = keyword.value.trim().toLowerCase()

    if (normalizedKeyword.length === 0) {
      return categories.value
    }

    const result: SettingAccessCategory[] = []

    for (const category of categories.value) {
      const categoryHit = category.title.toLowerCase().includes(normalizedKeyword)

      const matchedSettings: SettingAccessResult[] = []

      for (const setting of category.settings) {
        const groupName = settingLabel(setting.settingKey).toLowerCase()

        const groupDescription = settingDescription(setting.settingKey).toLowerCase()

        if (categoryHit || groupName.includes(normalizedKeyword) || groupDescription.includes(normalizedKeyword)) {
          matchedSettings.push(setting)
          continue
        }

        const matchedFields = setting.fields.filter((field) => {
          const name = fieldLabel(setting.settingKey, field.fieldKey).toLowerCase()

          const description = fieldDescription(setting.settingKey, field.fieldKey).toLowerCase()

          return name.includes(normalizedKeyword) || description.includes(normalizedKeyword)
        })

        if (matchedFields.length > 0) {
          matchedSettings.push({ ...setting, fields: matchedFields })
        }
      }
      if (matchedSettings.length > 0) {
        result.push({ ...category, settings: matchedSettings })
      }
    }
    return result
  })

  /** 弹层打开时重新读取字段访问策略 */
  async function loadAccess() {
    startLoading()
    try {
      settings.value = await fetchSettingFieldAccessList()
    }
    finally {
      stopLoading()
    }
  }

  /**
   * 将搜索框输入统一成文本
   * @param value 输入或选项组件返回的值
   */
  function handleKeywordUpdate(value: string | number) {
    keyword.value = String(value)
  }

  watch(options.open, (open) => {
    if (open) {
      keyword.value = ''
      void loadAccess()
    }
  })

  /**
   * OptionSelect 返回 unknown，仅接受后端约定的字段访问级别
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   * @param value 输入或选项组件返回的值
   */
  function updateAccess(settingKey: string, fieldKey: string, value: unknown) {
    if (!isEnumValue(SETTING_FIELD_ACCESS, value)) {
      return
    }

    const setting = settings.value.find(entry => entry.settingKey === settingKey)

    const field = setting?.fields.find(entry => entry.fieldKey === fieldKey)

    if (field) {
      field.access = value
    }
  }

  /** 保存所有设置字段的访问策略 */
  async function handleSubmit() {
    startSaving()
    try {
      await fetchSettingFieldAccessSave({
        settings: settings.value.map(setting => ({
          settingKey: setting.settingKey,
          fieldAccess: Object.fromEntries(setting.fields.map(field => [field.fieldKey, field.access])),
          version: setting.version,
        })),
      })
      options.setOpen(false)
      await options.onSaved()
      toast.success(t('common.saveSuccess'))
    }
    finally {
      stopSaving()
    }
  }

  return {
    open: options.open,
    loading,
    saving,
    settings,
    keyword,
    accessOptions,
    filteredCategories,
    setOpen: options.setOpen,
    settingLabel,
    settingDescription,
    fieldLabel,
    fieldDescription,
    handleKeywordUpdate,
    updateAccess,
    handleSubmit,
  }
}

export type UseSettingAccessReturn = ReturnType<typeof useSettingAccess>
