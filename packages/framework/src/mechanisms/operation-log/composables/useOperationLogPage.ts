import type { OperationHistoryResult } from '@panova/framework/service/api'
import type { OperationLogDefinition } from '../definition'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { OPERATION_LOG_PATH_SEGMENT, OPERATION_LOG_SELECTED_QUERY } from '@panova/framework/constants'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { getPathname } from '@panova/utils/url'
import { useQuery } from '@tanstack/vue-query'
import { computed, onActivated, onDeactivated, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOperationTimeline } from './useOperationTimeline'
import { operationLogKeys } from './utils/operation-log-keys'

/**
 * 读取地址中要选中的操作 ID
 *
 * @param value 路由查询参数的值
 * @returns 操作 ID；没有时为 null
 */
function selectedQueryOf(value: unknown): Nullable<string> {
  return typeof value === 'string' && value.length > 0
    ? value
    : null
}

/**
 * 完整日志页的单据、标题、时间线和当前选中的操作
 * 缓存中的页面仍能读到全局路由变化，因此在创建时固定单据 ID、页签路径和列表路由
 *
 * @param definition 父页面 `operation-log.ts` 的声明
 * @returns 单据 ID、标题、时间线、选中操作及其链接、上下条切换和关闭方法
 */
export function useOperationLogPage<TDetail>(definition: OperationLogDefinition<TDetail>) {
  const { t } = useI18n()

  const { route, router, closeTab } = useNavigation()

  /** 单据名同步到页签标题 */
  const tabStore = useMultiTabStore()

  // 1. 固定本页的单据 ID、页签路径和列表页路径
  /** 创建时的单据 ID */
  const id = String(route.params.id ?? '')

  /** 创建时的页签路径 */
  const path = route.fullPath

  /** 不含查询参数的页面路径，判断当前路由是否还是本页 */
  const pathname = getPathname(path)

  /** 列表页路由名，由路由转换写入 meta */
  const operationLogOf = typeof route.meta.operationLogOf === 'string'
    ? route.meta.operationLogOf
    : undefined

  /** 列表页路径；找不到时去掉 `/:id/operation-log` 两段 */
  const listPath = router.getRoutes().find(item => item.name === operationLogOf)?.path
    ?? route.path.slice(0, route.path.lastIndexOf(`/${id}/${OPERATION_LOG_PATH_SEGMENT}`))

  // 2. 单据详情只用于标题，读取失败时标题退回单据 ID
  /** 单据详情 */
  const detailQuery = useQuery({
    queryKey: operationLogKeys.detail(pathname),
    queryFn: () => definition.fetchDetail(id),
  })

  /** 单据名，详情未读到时为单据 ID */
  const name = computed(() => detailQuery.data.value
    ? definition.title(detailQuery.data.value)
    : id)

  /** 页签标题 */
  const title = computed(() => t('page.operationLog.pageTitle', { name: name.value }))

  /** 标题下方的单据类型和单据号，如“销售订单 · SO202610280001” */
  const subtitle = computed(() => `${t(definition.subject)} · ${name.value}`)

  watch(title, value => tabStore.setTabTitle(path, value), { immediate: true })

  // 3. 时间线与选中的操作；未手动选择或选中项被筛掉时选第一条
  /** 时间线 */
  const timeline = useOperationTimeline({ queries: definition, id, enabled: true })

  /** 页签是否切走过；首次显示时时间线刚创建，不用更新范围 */
  let deactivated = false

  onDeactivated(() => {
    deactivated = true
  })

  // 页签切回时，默认范围要包含切走期间的操作
  onActivated(() => {
    if (deactivated)
      timeline.refreshRange()
  })

  /** 用户选中的操作 ID，首次取地址中的参数，抽屉“在完整日志中查看”和复制的链接都带这个参数 */
  const selectedId = shallowRef<Nullable<string>>(selectedQueryOf(route.query[OPERATION_LOG_SELECTED_QUERY]))

  // 页面已在页签中时再从抽屉跳过来，只有查询参数变化，需要重新选中
  watch(() => route.query[OPERATION_LOG_SELECTED_QUERY], (value) => {
    const operationId = selectedQueryOf(value)

    if (route.path === pathname && operationId)
      selectedId.value = operationId
  })

  /** 当前显示详情的操作；地址中的操作不在已加载的范围里时也选第一条 */
  const selected = computed<Nullable<OperationHistoryResult>>(() =>
    timeline.items.value.find(item => item.id === selectedId.value) ?? timeline.items.value[0] ?? null)

  /** 当前操作在已加载列表中的位置，从 0 开始 */
  const selectedIndex = computed(() => selected.value
    ? timeline.items.value.indexOf(selected.value)
    : -1)

  /** 当前操作的链接，打开后直接选中这条 */
  const selectedLink = computed(() => {
    if (!selected.value)
      return ''

    const search = new URLSearchParams({ [OPERATION_LOG_SELECTED_QUERY]: selected.value.id })

    return new URL(router.options.history.createHref(`${pathname}?${search}`), window.location.origin).href
  })

  /** 是否还有上一条 */
  const hasPrevious = computed(() => selectedIndex.value > 0)

  /** 是否还有下一条，未加载的下一页也算 */
  const hasNext = computed(() => selectedIndex.value >= 0
    && (selectedIndex.value < timeline.items.value.length - 1 || !!timeline.query.hasNextPage.value))

  /**
   * 选中一条操作
   *
   * @param operationId 操作 ID
   */
  function select(operationId: string) {
    selectedId.value = operationId
  }

  /**
   * 选中上一条，即更新的一条
   */
  function selectPrevious() {
    const previous = timeline.items.value[selectedIndex.value - 1]

    if (previous)
      select(previous.id)
  }

  /**
   * 选中下一条，即更早的一条；已到已加载的末尾时先加载下一页
   */
  async function selectNext() {
    if (selectedIndex.value === timeline.items.value.length - 1 && timeline.query.hasNextPage.value)
      await timeline.query.fetchNextPage()

    const next = timeline.items.value[selectedIndex.value + 1]

    if (next)
      select(next.id)
  }

  /**
   * 关闭本页；仍为当前页签时回到列表
   * 页签地址会随查询参数更新，按不含参数的路径找到页签当前的地址
   */
  async function close() {
    const tabPath = tabStore.tabs.find(tab => getPathname(tab.path) === pathname)?.path ?? path

    await closeTab(tabPath, listPath)
  }

  return {
    id,
    title,
    subtitle,
    timeline,
    selected,
    selectedIndex,
    hasPrevious,
    hasNext,
    select,
    selectPrevious,
    selectNext,
    selectedLink,
    close,
  }
}
