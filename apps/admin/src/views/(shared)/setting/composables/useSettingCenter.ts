import type { SettingOverrideState } from '@panova/framework/components/setting'
import type { SettingDefinitionType, SettingScope } from '@panova/framework/enums'
import type { SettingPanelDefinition } from '@panova/framework/plugin'
import type {
  EffectiveSettingResult,
  SettingContextApi,
  SettingFieldStateResult,
} from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { SETTING_OVERRIDE_STATE } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE, SETTING_SCOPE } from '@panova/framework/enums'
import { getSettingPanels } from '@panova/framework/plugin'
import { fetchSettingClientIp } from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { klona } from 'klona/json'
import { computed, readonly, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SETTING_CATALOG } from '../components/panels/index'
import { zodFieldErrors } from '../shared/setting-form'
import { settingCategoryLabelKey, settingDescKey, settingLabelKey } from '../shared/setting-keys'

/** 左侧导航中的设置组 */
export interface SettingNavigationOption<TKey extends string = SettingDefinitionType> {
  key: TKey
  label: string
}

/** 左侧导航里的一个分类，含该分类下的设置组 */
export interface SettingNavigationCategory<TKey extends string = SettingDefinitionType> {
  category: string
  label: string
  items: SettingNavigationOption<TKey>[]
}

/**
 * 系统设置入口配置；平台和工作区分别提供自己的配置层与 API
 * 面板目录固定使用共享注册表，设置组是否出现由字段访问策略决定
 */
export interface UseSettingCenterOptions {
  /** 当前维护平台默认值还是租户配置，由入口持有并决定能否切换 */
  contextType: Readonly<Ref<SettingScope>>
  /** 当前设置的读取和保存接口；未选定所需工作区或租户时为 null */
  api: Readonly<Ref<Nullable<SettingContextApi>>>
}

/**
 * 字段访问策略的索引键；字段编码只在所属设置组内唯一，需要和设置组编码一起区分
 *
 * @param settingKey 设置组编码
 * @param fieldKey 设置字段编码
 * @returns 写入和查找索引共用的键
 */
function fieldStateKey(settingKey: SettingDefinitionType, fieldKey: string): string {
  return `${settingKey}:${fieldKey}`
}

/**
 * 管理设置加载、草稿与保存；source 保留服务端原值，draft 供表单编辑；
 * 租户层再根据字段来源判断当前设置组是覆盖还是继承平台默认值
 *
 * @param options 入口提供的配置层和 API
 * @returns 设置数据、字段权限和公共操作
 */
export function useSettingCenter(options: UseSettingCenterOptions) {
  const { t } = useI18n()

  // 加载需要防止旧响应回写，保存只需阻止重复提交，因此使用两套状态
  const { loading, run, invalidate } = useRaceGuard()

  /** 独立守护客户端 IP 读取，避免面板或上下文切换时过期结果回写 */
  const { run: runClientIp, invalidate: invalidateClientIp } = useRaceGuard()

  /** 保存状态与加载状态分开，避免重复提交 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 加载或保存期间锁住上下文切换和提交 */
  const isBusy = computed(() => saving.value || loading.value)

  /** 配置层由入口注入，共享层不推断登录身份 */
  const contextType = options.contextType

  /** source 保存服务端原值，用于判断是否有未保存的修改；draft 供表单编辑 */
  const source = ref<Nullable<EffectiveSettingResult>>(null)

  /** 供各设置面板编辑的独立草稿 */
  const draft = ref<Nullable<EffectiveSettingResult>>(null)

  /** 左侧导航当前选中的设置组 */
  const activeSettingKey = ref<SettingDefinitionType>(SETTING_CATALOG[0]?.key ?? SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE)

  /** 设置导航的搜索词 */
  const keyword = ref('')

  /** 服务端识别的客户端 IP，供管理员核对当前地址是否在允许范围内 */
  const clientIp = ref<Nullable<string>>(null)

  /** 打开 IP 白名单设置时读取当前客户端 IP，读取失败时允许重试 */
  async function loadClientIp() {
    if (clientIp.value) {
      return
    }
    await runClientIp(async (isStale) => {
      try {
        const ip = await fetchSettingClientIp()

        if (!isStale()) {
          if (ip) {
            clientIp.value = ip
          }
          else {
            clientIp.value = null
          }
        }
      }
      catch {
        // 辅助提示读取失败时保持 null，避免阻断后续打开白名单面板时重试
      }
    })
  }

  /** 判断当前入口是否为租户设置层 */
  const isTenantContext = computed(() => contextType.value === SETTING_SCOPE.TENANT)

  /** 入口尚未提供读取和保存接口时不加载，等待选定工作区或租户 */
  const needsContextSelection = computed(() => options.api.value === null)

  /** 按「设置组:字段」索引访问策略，避免各面板重复遍历 */
  const fieldStateIndex = computed(() => {
    const index = new Map<string, SettingFieldStateResult>()

    for (const field of draft.value?.fields ?? []) {
      index.set(fieldStateKey(field.settingKey, field.fieldKey), field)
    }
    return index
  })

  /**
   * 读取字段的可见性、编辑权限和取值来源
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldState(settingKey: SettingDefinitionType, fieldKey: string): SettingFieldStateResult | undefined {
    return fieldStateIndex.value.get(fieldStateKey(settingKey, fieldKey))
  }

  /**
   * 判断设置字段是否可展示
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldVisible(settingKey: SettingDefinitionType, fieldKey: string): boolean {
    return fieldState(settingKey, fieldKey)?.visible === true
  }

  /**
   * 保存期间临时禁用原本可编辑的字段
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldEditable(settingKey: SettingDefinitionType, fieldKey: string): boolean {
    return fieldState(settingKey, fieldKey)?.editable === true && !saving.value
  }

  /**
   * 判断服务端策略是否只读，不把保存期间的临时禁用算进去
   * @param settingKey 设置组编码
   * @param fieldKey 设置字段编码
   */
  function fieldReadonly(settingKey: SettingDefinitionType, fieldKey: string): boolean {
    const state = fieldState(settingKey, fieldKey)

    return state?.visible === true && state.editable === false
  }

  /** 把插件提供的设置面板加入框架设置目录 */
  const settingCatalog = computed<SettingPanelDefinition[]>(() => [
    ...SETTING_CATALOG,
    ...getSettingPanels(),
  ].toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0)))

  /**
   * 租户层不展示已被平台整组隐藏的设置，同时检查插件声明的显隐条件
   * @param entry 设置组注册项
   */
  function settingVisible(entry: SettingPanelDefinition): boolean {
    if (entry.visible && !entry.visible()) {
      return false
    }
    if (!isTenantContext.value) {
      return true
    }
    return (draft.value?.fields ?? []).some(field => field.settingKey === entry.key && field.visible)
  }

  /** 左侧导航按字段可见性和搜索词过滤 */
  const visibleGroups = computed(() => {
    const normalizedKeyword = keyword.value.trim().toLowerCase()

    return settingCatalog.value.filter((group) => {
      if (!settingVisible(group)) {
        return false
      }
      if (normalizedKeyword.length === 0) {
        return true
      }
      return group.key.includes(normalizedKeyword)
        || t(settingLabelKey(group.key)).toLowerCase().includes(normalizedKeyword)
        || t(settingDescKey(group.key)).toLowerCase().includes(normalizedKeyword)
    })
  })

  /** 把筛选结果按分类整理成导航结构 */
  const navigationCategories = computed<SettingNavigationCategory[]>(() => {
    const categories = new Map<string, SettingNavigationCategory>()

    for (const group of visibleGroups.value) {
      const item: SettingNavigationOption = {
        key: group.key,
        label: t(settingLabelKey(group.key)),
      }

      const category = categories.get(group.category)

      if (category) {
        category.items.push(item)
      }
      else {
        categories.set(group.category, {
          category: group.category,
          label: t(settingCategoryLabelKey(group.category)),
          items: [item],
        })
      }
    }
    return [
      ...categories.values(),
    ]
  })

  /** 面板由共享目录与插件扩展决定，是否展示由显隐与字段访问策略过滤 */
  const activePanelDefinition = computed(() => settingCatalog.value.find(group => group.key === activeSettingKey.value && settingVisible(group)))

  /** 当前设置组对应的面板组件 */
  const activePanel = computed(() => activePanelDefinition.value?.panel)

  /** 只比较当前设置组，其他面板的草稿不会影响保存按钮 */
  const hasUnsavedChanges = computed(() => {
    const definition = activePanelDefinition.value

    if (!definition) {
      return false
    }

    const sourceValue = source.value
      ? definition.value(source.value)
      : undefined

    const draftValue = draft.value
      ? definition.value(draft.value)
      : undefined

    return JSON.stringify(sourceValue) !== JSON.stringify(draftValue)
  })

  /** 保存被校验拦下后才显示错误，之后随草稿修改实时更新 */
  const { state: validationRevealed, setTrue: revealValidation, setFalse: hideValidation } = useBoolean()

  /** 当前设置组的字段错误，面板按字段路径取出显示在对应输入框上 */
  const validationErrors = computed<Readonly<Record<string, string>>>(() => {
    const definition = activePanelDefinition.value

    if (!validationRevealed.value || !definition?.schema || !draft.value) {
      return {}
    }

    const result = definition.schema().safeParse(definition.value(draft.value))

    return result.success
      ? {}
      : zodFieldErrors(result.error)
  })

  // 换到别的设置组时不带着上一组的错误
  watch(activeSettingKey, hideValidation)

  /** 全局层固定为全局值；租户层根据字段来源判断覆盖或继承 */
  const overrideState = computed<SettingOverrideState>(() => {
    if (!isTenantContext.value) {
      return SETTING_OVERRIDE_STATE.GLOBAL
    }

    const overridden = (draft.value?.fields ?? [])
      .some(field => field.settingKey === activeSettingKey.value && field.source === SETTING_SCOPE.TENANT)

    return overridden ? SETTING_OVERRIDE_STATE.OVERRIDDEN : SETTING_OVERRIDE_STATE.INHERITED
  })

  /** 当前项被筛掉时切到第一个可见设置组 */
  watch(visibleGroups, (groups) => {
    if (!groups.some(group => group.key === activeSettingKey.value)) {
      activeSettingKey.value = groups[0]?.key ?? SETTING_DEFINITION_TYPE.SYSTEM_APPEARANCE
    }
  })

  // 记录加载当前草稿时使用的 API；保存前核对，防止把旧租户的草稿写给新租户
  let draftApi: Nullable<SettingContextApi> = null

  /** 每次操作都读取当前 API，以跟随配置层或租户切换 */
  function currentSettingApi(): Nullable<SettingContextApi> {
    return options.api.value
  }

  /** 加载服务端值，并创建独立草稿 */
  async function loadSettings() {
    // 1. 确认当前配置层和租户，切换后先清空旧草稿
    const api = currentSettingApi()

    if (!api) {
      // 未选租户等上下文时，清空之前加载的数据，并作废尚未返回的响应
      invalidate()
      invalidateClientIp()
      source.value = null
      draft.value = null
      draftApi = null
      return
    }
    // 切换了配置层或租户：先清空旧草稿，读取失败时页面保持空白且不能保存
    if (api !== draftApi) {
      source.value = null
      draft.value = null
      draftApi = null
    }

    // 2. 加载当前设置，忽略切换配置层或租户前发出的旧请求
    await run(async (isStale) => {
      try {
        const result = await api.load()

        if (isStale()) {
          return
        }

        // 3. 分别保存服务端原值和编辑副本，并记录草稿所属的 API
        source.value = result
        draft.value = klona(result)
        draftApi = api
        hideValidation()
      }
      catch (error) {
        if (!isStale()) {
          toastRequestError(error)
        }
      }
    })
  }

  // 仅在激活 IP 白名单面板且草稿已加载时按需读取客户端 IP，离开或切换面板时作废未完成请求
  watch(
    [
      () => activePanelDefinition.value?.key === SETTING_DEFINITION_TYPE.IP_ALLOW_POLICY,
      draft,
    ],
    ([isIpAllowActive, currentDraft]) => {
      if (isIpAllowActive && currentDraft !== null) {
        void loadClientIp()
      }
      else {
        invalidateClientIp()
      }
    },
    { immediate: true },
  )

  /**
   * 切换左侧导航当前打开的设置组
   * @param settingKey 设置组编码
   */
  function setActiveSetting(settingKey: SettingDefinitionType) {
    activeSettingKey.value = settingKey
  }

  /**
   * 更新一个可编辑字段的草稿值
   *
   * @param settingKey 设置组编码
   * @param section 从草稿聚合对象里取出该组对象，比如水印组取 view.watermark
   * @param key 要更新的字段名
   * @param value 与字段名对应的强类型值
   */
  function updateField<TValue extends object, TKey extends keyof TValue & string>(
    settingKey: SettingDefinitionType,
    section: (view: EffectiveSettingResult) => Nullable<TValue> | undefined,
    key: TKey,
    value: TValue[TKey],
  ) {
    if (!draft.value || !fieldEditable(settingKey, key)) {
      return
    }

    const target = section(draft.value)

    if (target) {
      target[key] = value
    }
  }

  /**
   * 执行写请求并重新加载生效值；失败时由全局错误处理统一提示
   *
   * @param request 要执行的写请求
   * @param successMessage 成功后的提示文案
   */
  async function submitAndReload(request: () => Promise<unknown>, successMessage: string) {
    startSaving()
    try {
      await request()
      await loadSettings()
      toast.success(successMessage)
    }
    finally {
      stopSaving()
    }
  }

  /** 通过统一保存接口提交当前设置组 */
  async function saveActiveSetting() {
    // 1. 固定本次草稿、API 和设置组，确认它们仍属于同一配置层和租户
    const view = draft.value

    const api = currentSettingApi()

    const definition = activePanelDefinition.value

    if (!view || !api || api !== draftApi || !definition || !hasUnsavedChanges.value || isBusy.value) {
      return
    }

    // 2. 校验当前设置组，失败时在对应字段显示错误
    if (definition.schema && !definition.schema().safeParse(definition.value(view)).success) {
      revealValidation()
      return
    }

    // 3. 只提交当前设置组，再重新读取实际生效值
    const meta = source.value?.editMeta?.[definition.key]

    await submitAndReload(
      () => api.save({
        settingKey: definition.key,
        value: definition.value(view),
        ...meta,
      }),
      t('common.saveSuccess'),
    )
  }

  /** 删除当前组的租户覆盖，恢复继承平台默认值 */
  async function revertActiveSetting() {
    const removeOverride = currentSettingApi()?.removeOverride

    if (overrideState.value !== SETTING_OVERRIDE_STATE.OVERRIDDEN || !removeOverride || isBusy.value) {
      return
    }

    const meta = source.value?.editMeta?.[activeSettingKey.value]

    await submitAndReload(
      () => removeOverride({
        settingKey: activeSettingKey.value,
        id: meta?.id,
        version: meta?.version,
      }),
      t('page.system.setting.center.revertSuccess'),
    )
  }

  return {
    loading,
    saving,
    isBusy,
    contextType,
    isTenantContext,
    needsContextSelection,
    keyword,
    clientIp: readonly(clientIp),
    draft,
    activeSettingKey,
    hasUnsavedChanges,
    overrideState,
    navigationCategories,
    activePanel,
    loadSettings,
    setActiveSetting,
    fieldVisible,
    fieldEditable,
    fieldReadonly,
    validationErrors,
    updateField,
    saveActiveSetting,
    revertActiveSetting,
  }
}

/** 页面和各设置面板共用的系统设置状态与操作 */
export type UseSettingCenterReturn = ReturnType<typeof useSettingCenter>
