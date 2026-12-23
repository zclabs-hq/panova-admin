import type { FilterViewType, TableViewConfig, UserTableViewResult } from '@panova/framework/service/api'
import type { ComputedRef, Ref } from 'vue'
import type { UseTableInitializeReturn } from './utils/initialize-query'
import {
  fetchUserTableViewCreate,
  fetchUserTableViewDefault,
  fetchUserTableViewDelete,
  fetchUserTableViewUpdate,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/** 个人表格视图状态初始化参数 */
interface UseSavedTableViewsOptions {
  /** 与筛选区共用的初始化查询 */
  initialization: UseTableInitializeReturn
  /** 当前筛选模式，保存时一并提交 */
  viewType: ComputedRef<FilterViewType>
  /** 当前已应用状态对应的视图快照 */
  viewConfig: ComputedRef<TableViewConfig>
  /** 当前选中的个人视图 */
  activeView: Ref<UserTableViewResult | undefined>
}

/**
 * 管理当前表格的个人视图列表和写操作；保存与删除期间禁止重复提交
 * @param options 表格身份、当前视图与筛选排序快照读取能力
 */
export function useSavedTableViews(options: UseSavedTableViewsOptions) {
  const { t } = useI18n()

  const { initialization } = options

  /** 当前表格可用的个人视图 */
  const views = computed(() => initialization.data.value?.filter?.views ?? [])

  /** 另存视图对话框中的名称草稿 */
  const saveName = shallowRef('')

  /** 视图写入状态，防止重复提交 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 另存为对话框状态及其设置入口 */
  const { state: saveOpen, setValue: setSaveOpenState } = useBoolean()

  /**
   * 设置另存视图弹层状态；关闭时清理未提交名称
   * @param open 另存对话框目标打开状态
   */
  function setSaveOpen(open: boolean) {
    if (!open) {
      saveName.value = ''
    }
    setSaveOpenState(open)
  }

  /**
   * 更新待保存的视图名称
   * @param name 用户输入的视图名称
   */
  function setSaveName(name: string) {
    saveName.value = name
  }

  /**
   * 保存后重新读取视图，切换身份后不再更新原页面或发起查询
   * @param scopeKey 发起写入时的身份
   * @param id 保存后需要选中的视图，删除时为空
   */
  async function refresh(scopeKey: string, id?: string) {
    if (scopeKey !== initialization.scopeKey.value) {
      return false
    }

    const result = await initialization.refetch()

    if (scopeKey !== initialization.scopeKey.value) {
      return false
    }
    options.activeView.value = result.isSuccess
      ? result.data.filter?.views.find(view => view.id === id)
      : undefined
    return true
  }

  /**
   * 另存当前已应用状态
   * @param name 待创建视图的名称
   */
  async function createView(name: string) {
    if (saving.value) {
      return false
    }

    const scopeKey = initialization.scopeKey.value

    startSaving()
    try {
      // 1. 保存当前已应用的配置，取得服务端生成的视图 ID
      const id = await fetchUserTableViewCreate({
        tableKey: initialization.tableKey,
        name,
        viewType: options.viewType.value,
        viewConfig: options.viewConfig.value,
        sort: views.value.length,
      })

      // 2. 重新读取后再按 ID 选中，使用服务端返回的完整视图配置
      if (!await refresh(scopeKey, id))
        return false
      toast.success(t('advancedFilter.viewSaved'))
      return true
    }
    catch (cause) {
      toastRequestError(cause)
      return false
    }
    finally {
      stopSaving()
    }
  }

  /** 用当前已应用状态覆盖选中的视图 */
  async function overwriteView() {
    // 1. 固定要覆盖的视图，沿用其名称、顺序和版本号
    const view = options.activeView.value

    if (view == null || saving.value) {
      return false
    }

    const scopeKey = initialization.scopeKey.value

    startSaving()
    try {
      await fetchUserTableViewUpdate(view.id, {
        name: view.name,
        viewType: options.viewType.value,
        viewConfig: options.viewConfig.value,
        sort: view.sort,
        version: view.version,
      })

      // 2. 保存后重新读取并按原 ID 选中，后续编辑使用最新版本号
      if (!await refresh(scopeKey, view.id))
        return false
      toast.success(t('advancedFilter.viewUpdated'))
      return true
    }
    catch (cause) {
      toastRequestError(cause)
      return false
    }
    finally {
      stopSaving()
    }
  }

  /** 删除当前选中的视图；二次确认由界面层完成 */
  async function removeView() {
    const view = options.activeView.value

    if (view == null || saving.value) {
      return false
    }

    const scopeKey = initialization.scopeKey.value

    startSaving()
    try {
      await fetchUserTableViewDelete(view.id, view.version)
      if (!await refresh(scopeKey))
        return false
      toast.success(t('advancedFilter.viewDeleted'))
      return true
    }
    catch (cause) {
      toastRequestError(cause)
      return false
    }
    finally {
      stopSaving()
    }
  }

  /** 把当前选中的视图设为默认 */
  async function setDefaultView() {
    const view = options.activeView.value

    if (view == null || saving.value) {
      return false
    }

    const scopeKey = initialization.scopeKey.value

    startSaving()
    try {
      await fetchUserTableViewDefault(view.id)
      if (!await refresh(scopeKey, view.id))
        return false
      toast.success(t('advancedFilter.defaultViewUpdated'))
      return true
    }
    catch (cause) {
      toastRequestError(cause)
      return false
    }
    finally {
      stopSaving()
    }
  }

  /** 另存当前已应用状态 */
  async function saveAs() {
    const name = saveName.value.trim()

    if (name.length === 0) {
      return
    }
    if (await createView(name)) {
      setSaveOpen(false)
    }
  }

  return {
    views,
    saving,
    saveOpen,
    saveName,
    setSaveOpen,
    setSaveName,
    saveAs,
    overwriteView,
    removeView,
    setDefaultView,
  }
}
