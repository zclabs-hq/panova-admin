import type { WorkspaceType } from '@panova/framework/enums'
import type { DashboardWidgetDefinition } from '@panova/framework/plugin'
import type { DashboardLayoutResult } from '@panova/framework/service/api'
import type { DashboardLayoutEntry } from '../shared'
import { EDIT_DASHBOARD_LAYOUT } from '@panova/framework/components/dashboard'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { WORKSPACE_TYPE } from '@panova/framework/enums'
import { getDashboardWidgets } from '@panova/framework/plugin'
import {
  fetchDashboardLayout,
  fetchResetDashboardLayout,
  fetchSaveDashboardLayout,
} from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { useEventBus } from '@vueuse/core'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  mergeDashboardLayoutEntries,
  reorderDashboardEntries,
  stepWidgetSpan,
  toDashboardLayoutSaveParams,
} from '../shared'

/** 工作台组合式函数初始化参数 */
export interface UseDashboardWorkbenchOptions {
  /** 当前工作区标识 */
  workspace: 'platform' | 'workspace'
}

/**
 * 管理工作台卡片收集、个人布局读取、编辑时的拖拽排序、宽度调整、保存与重置
 *
 * @param options 工作台工作区配置
 * @returns 工作台响应式状态与交互动作集合
 */
export function useDashboardWorkbench(options: UseDashboardWorkbenchOptions) {
  const { t } = useI18n()

  const { route } = useNavigation()

  const pagePath = route.path

  /** TanStack Query 客户端，用于更新个人工作台布局缓存 */
  const queryClient = useQueryClient()

  /** 当前工作区对应的后端 WorkspaceType 编码 */
  const workspaceType: WorkspaceType = options.workspace === 'platform'
    ? WORKSPACE_TYPE.PLATFORM
    : WORKSPACE_TYPE.TENANT

  /** 个人布局查询缓存键 */
  const layoutQueryKey = ['dashboard-layout', options.workspace]

  /** 读取当前用户在当前工作区的已保存布局 */
  const layoutQuery = useQuery<DashboardLayoutResult>({
    queryKey: layoutQueryKey,
    queryFn: ({ signal }) => fetchDashboardLayout(signal),
    staleTime: 60_000,
  })

  /** 是否处于工作台编辑态 */
  const { state: editing, setTrue: startEditing, setFalse: stopEditing } = useBoolean()

  /** 侧边「自定义工作台」配置抽屉是否打开 */
  const { state: customizeSheetOpen, setTrue: showCustomizeSheet, setFalse: hideCustomizeSheet } = useBoolean()

  /** 保存布局请求中状态 */
  const { state: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean()

  /** 重置布局请求中状态 */
  const { state: resetting, setTrue: startResetting, setFalse: stopResetting } = useBoolean()

  /** 恢复默认布局二次确认弹窗是否打开 */
  const { state: resetDialogOpen, setTrue: showResetDialog, setFalse: hideResetDialog } = useBoolean()

  /** 编辑态下的工作台草稿卡片列表 */
  const draftEntries = shallowRef<DashboardLayoutEntry[]>([])

  /** 统一读取当前工作区已通过启用与权限筛选的全部卡片 */
  const availableDefinitions = computed<DashboardWidgetDefinition[]>(() => (
    getDashboardWidgets(options.workspace)
  ))

  /** 基于后端持久化布局生成的有效卡片列表 */
  const persistedEntries = computed<DashboardLayoutEntry[]>(() => (
    mergeDashboardLayoutEntries(
      availableDefinitions.value,
      layoutQuery.data.value,
    )
  ))

  /** 当前卡片列表，编辑时用草稿 */
  const activeEntries = computed<DashboardLayoutEntry[]>(() => (
    editing.value ? draftEntries.value : persistedEntries.value
  ))

  /** 当前工作台可见卡片列表 */
  const visibleEntries = computed<DashboardLayoutEntry[]>(() => (
    activeEntries.value.filter(entry => entry.visible)
  ))

  /** 布局是否正在首次加载 */
  const loadingLayout = computed(() => layoutQuery.isPending.value)

  /** 同步持久化结果到编辑草稿 */
  function syncDraftFromPersisted(): void {
    draftEntries.value = persistedEntries.value.map(entry => ({ ...entry }))
  }

  /** 进入工作台编辑态 */
  function handleStartEdit(): void {
    syncDraftFromPersisted()
    startEditing()
  }

  /**
   * 进入编辑态；首次从其他页进入时先加载个人布局，再复制草稿，重复打开时保留未保存的改动
   * @returns 是否处于编辑态，布局读取失败或已离开首页时为 false
   */
  async function handleEnterEdit(): Promise<boolean> {
    if (editing.value)
      return true
    if (!layoutQuery.data.value && !(await layoutQuery.refetch({ cancelRefetch: false })).isSuccess)
      return false
    if (route.path === pagePath && !editing.value)
      handleStartEdit()
    return editing.value
  }

  // 头像菜单的「首页布局」从其他页跳回首页后通知进入编辑态
  useEventBus(EDIT_DASHBOARD_LAYOUT).on(async (path) => {
    if (path === pagePath)
      await handleEnterEdit()
  })

  /** 退出编辑态并放弃未保存草稿 */
  function handleCancelEdit(): void {
    stopEditing()
    hideCustomizeSheet()
    draftEntries.value = []
  }

  /** 打开侧边配置抽屉，如尚未进入编辑态则同步开启 */
  function handleOpenCustomizeSheet(): void {
    if (!editing.value)
      handleStartEdit()
    showCustomizeSheet()
  }

  /** 关闭侧边配置抽屉 */
  function handleCloseCustomizeSheet(): void {
    hideCustomizeSheet()
  }

  /**
   * 应用卡片排序，抽屉传入全部卡片，主界面只传入可见卡片
   *
   * @param entries 拖拽后的卡片列表
   */
  function handleReorderEntries(entries: DashboardLayoutEntry[]): void {
    draftEntries.value = reorderDashboardEntries(draftEntries.value, entries)
  }

  /**
   * 切换某张卡片的显隐状态
   *
   * @param widgetKey 卡片唯一标识
   * @param visible 目标可见状态
   */
  function handleToggleVisible(widgetKey: string, visible: boolean): void {
    draftEntries.value = draftEntries.value.map(entry => (
      entry.widgetKey === widgetKey
        ? { ...entry, visible }
        : entry
    ))
  }

  /**
   * 在卡片允许的宽度档位间放大或缩小一档
   *
   * @param widgetKey 卡片唯一标识
   * @param direction 调整方向
   */
  function handleStepSpan(widgetKey: string, direction: 'shrink' | 'expand'): void {
    draftEntries.value = draftEntries.value.map(entry => (
      entry.widgetKey === widgetKey
        ? {
            ...entry,
            span: stepWidgetSpan(entry.span, entry.definition, direction),
          }
        : entry
    ))
  }

  /** 提交保存当前草稿布局 */
  async function handleSaveLayout(): Promise<void> {
    if (saving.value || resetting.value)
      return
    startSaving()
    try {
      // 1. 把当前草稿、版本号与暂时不可用的旧卡片一起提交
      const current = layoutQuery.data.value

      const savedWidgets = current?.customized
        ? current.widgets
        : []

      const payload = toDashboardLayoutSaveParams(workspaceType, draftEntries.value, current?.version ?? null, savedWidgets)

      const saved = await fetchSaveDashboardLayout(payload)

      // 2. 保存成功后更新缓存并退出编辑，失败时保留草稿
      queryClient.setQueryData(layoutQueryKey, saved)
      stopEditing()
      hideCustomizeSheet()
      draftEntries.value = []
      toast.success(t('page.dashboard.workbench.saveSuccess'))
    }
    finally {
      stopSaving()
    }
  }

  /**
   * 把卡片在完整列表中前移或后移一位，供键盘操作排序
   *
   * @param widgetKey 卡片标识
   * @param offset 移动方向：-1 前移，1 后移
   */
  function handleMoveEntry(widgetKey: string, offset: -1 | 1): void {
    const index = draftEntries.value.findIndex(entry => entry.widgetKey === widgetKey)

    const target = index + offset

    if (index < 0 || target < 0 || target >= draftEntries.value.length)
      return

    const next = [...draftEntries.value]

    const [moved] = next.splice(index, 1)

    if (moved)
      next.splice(target, 0, moved)
    draftEntries.value = next
  }

  /** 打开恢复默认布局的二次确认 */
  function handleOpenResetDialog(): void {
    showResetDialog()
  }

  /**
   * 切换恢复默认确认框的打开状态，重置进行中时不允许关闭
   *
   * @param open 目标打开状态
   */
  function handleResetConfirmOpenChange(open: boolean): void {
    if (open)
      showResetDialog()
    else if (!resetting.value)
      hideResetDialog()
  }

  /** 确认后清空自定义布局并恢复默认布局 */
  async function handleResetLayout(): Promise<void> {
    if (resetting.value || saving.value)
      return
    startResetting()
    try {
      const reset = await fetchResetDashboardLayout(layoutQuery.data.value?.version ?? null)

      queryClient.setQueryData<DashboardLayoutResult>(layoutQueryKey, reset)
      stopEditing()
      hideCustomizeSheet()
      hideResetDialog()
      draftEntries.value = []
      toast.success(t('page.dashboard.workbench.resetSuccess'))
    }
    finally {
      stopResetting()
    }
  }

  return {
    editing,
    customizeSheetOpen,
    saving,
    resetting,
    resetDialogOpen,
    loadingLayout,
    activeEntries,
    visibleEntries,
    handleEnterEdit,
    handleCancelEdit,
    handleOpenCustomizeSheet,
    handleCloseCustomizeSheet,
    handleReorderEntries,
    handleToggleVisible,
    handleStepSpan,
    handleMoveEntry,
    handleSaveLayout,
    handleOpenResetDialog,
    handleResetConfirmOpenChange,
    handleResetLayout,
  }
}

/** 工作台组合式函数返回类型 */
export type UseDashboardWorkbenchReturn = ReturnType<typeof useDashboardWorkbench>
