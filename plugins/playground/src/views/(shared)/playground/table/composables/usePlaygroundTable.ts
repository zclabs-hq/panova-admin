import type {
  DataTableColumn,
  DataTableDensity,
  DataTableVirtualScrollConfig,
} from '@panova/framework/components/data-table'
import type { Ref } from 'vue'
import type { PlaygroundGroupBy, SandboxUser } from '../shared'
import {
  DRAG_COLUMN_ID,
  INDEX_COLUMN_ID,
  rowDragColumn,
  SELECTION_COLUMN_ID,
  selectionColumn,
  useDataTable,
} from '@panova/framework/components/data-table'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { DEFAULT_PAGINATION } from '@panova/framework/constants'
import { useOperationLogSheet } from '@panova/framework/mechanisms/operation-log'
import { RECORD_NEW_ID } from '@panova/framework/mechanisms/record'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { PLAYGROUND_TABLE_KEY } from '#/constants/table-key'
import { createPlaygroundRowActions } from '../actions'
import { createPlaygroundColumns } from '../columns'
import {
  createMockUsers,
  getGroupByLabel,
  MOCK_USER_COUNT,
} from '../shared'

/** 左侧配置面板里的单个开关项；model 直接绑定开关的 ref */
interface ToggleControl {
  key: string
  label: string
  description: string
  model: Ref<boolean>
}

interface ToggleGroup {
  title: string
  items: ToggleControl[]
}

/** 页面顶部统计卡的数据结构 */
interface SummaryMetric {
  key: string
  label: string
  value: string | number
  helper: string
}

/** 示例表格初始分页大小 */
const DEFAULT_PAGE_SIZE = DEFAULT_PAGINATION.PAGE_SIZE

/** 长列表切换虚拟滚动的初始阈值 */
const DEFAULT_VIRTUAL_THRESHOLD = 80

/** 虚拟列表默认预渲染的行数 */
const DEFAULT_VIRTUAL_OVERSCAN = 12

/** 操作列默认固定在表格右侧 */
const DEFAULT_PINNING_RIGHT = ['actions']

/** 虚拟滚动根据预估行高计算滚动条总高度；不同密度使用不同估值 */
const estimatedSizeMap: Record<DataTableDensity, number> = {
  sm: 32,
  md: 36,
  lg: 40,
}

/**
 * 管理表格实验台的演示状态、配置和交互，页面组件负责展示
 * 开关按左侧面板分组，分页、分组和列固定的联动在文件末尾处理
 *
 * @returns 实验台页面需要的表格状态、设置开关和操作方法
 */
export function usePlaygroundTable() {
  const { t } = useI18n()

  /** 当前路由与页面跳转，记录页路径以当前页面路径为前缀 */
  const { route, navigateTo } = useNavigation()

  /** 固定创建时的列表路径，避免页面缓存期间受其他路由影响 */
  const recordBasePath = route.path

  // 表格特性开关：直接决定表格自身的渲染与交互行为
  const { state: isLoading } = useBoolean(false)

  /** 是否显示行勾选列 */
  const { state: showSelection } = useBoolean(true)

  /** 是否显示行序号 */
  const { state: showIndex } = useBoolean(true)

  /** 是否使用斑马纹行背景 */
  const { state: isStriped } = useBoolean(true)

  /** 是否显示单元格边框 */
  const { state: hasBorder } = useBoolean(true)

  /** 分页和全量滚动模式开关 */
  const { state: isPagination } = useBoolean(true)

  /** 是否使用虚拟列表渲染长表 */
  const { state: virtualScroll } = useBoolean(false)

  /** 是否显示列筛选入口 */
  const { state: showColumnFilters } = useBoolean(true)

  /** 是否显示表格底部区域 */
  const { state: showFooter } = useBoolean(true)

  /** 是否允许键盘移动表格焦点 */
  const { state: enableKeyboardNavigation } = useBoolean(true)

  /** 是否允许拖动表格行 */
  const { state: enableRowDrag } = useBoolean(false)

  /** 是否允许拖动表格列 */
  const { state: enableColumnDrag } = useBoolean(false)

  /** 是否启用行右键菜单 */
  const { state: enableRowContextMenu } = useBoolean(true)

  // 表格外围开关控制全局搜索、批量操作条和工具栏按钮的显示，不影响表格本体行为
  const { state: showGlobalFilter } = useBoolean(true)

  /** 是否展示批量操作区 */
  const { state: showBulkActions } = useBoolean(true)

  /** 工具栏是否允许切换列可见性 */
  const { state: showToolbarColumnToggle } = useBoolean(true)

  /** 工具栏是否显示刷新操作 */
  const { state: showToolbarRefresh } = useBoolean(true)

  /** 工具栏是否显示清除筛选操作 */
  const { state: showToolbarClearFilters } = useBoolean(true)

  /** 工具栏是否允许展开和折叠行 */
  const { state: showToolbarExpandToggle } = useBoolean(true)

  /** 当前表格行高密度 */
  const size = ref<DataTableDensity>('md')

  /** 当前每页展示的行数 */
  const pageSize = ref<number>(DEFAULT_PAGE_SIZE)

  /** 当前示例数据的分组方式 */
  const groupBy = ref<PlaygroundGroupBy>('none')

  // 虚拟滚动的两个滑杆参数；Slider 组件的 v-model 是数组，所以用 number[] 存单个值
  const virtualThreshold = ref<number[]>([DEFAULT_VIRTUAL_THRESHOLD])

  /** 用户设置的虚拟列表预渲染行数 */
  const virtualOverscan = ref<number[]>([DEFAULT_VIRTUAL_OVERSCAN])

  // 页面右上角的交互日志，各 handleXxx 都会往这里写最近一次操作，方便观察演示效果
  const lastInteraction = ref('点击、筛选、拖拽、展开或右键操作后，会在这里显示最近一次交互。')

  /** 表格使用的演示数据，与记录页采用相同的数量和生成规则 */
  const mockRows = ref<SandboxUser[]>(createMockUsers(MOCK_USER_COUNT))

  /** 根据各开关和当前语言生成表格列 */
  const columns = computed(() => {
    const systemColumns: DataTableColumn<SandboxUser>[] = []

    if (enableRowDrag.value) {
      systemColumns.push(rowDragColumn<SandboxUser>())
    }

    if (showSelection.value) {
      systemColumns.push(selectionColumn<SandboxUser>({ mode: 'multiple' }))
    }

    return [
      ...systemColumns,
      ...createPlaygroundColumns(t),
    ]
  })

  // paginationMode: 'client' 表示分页在前端本地完成（业务页通常是服务端分页）；
  // rowId 使用业务 ID，行顺序变化后选中、置顶和展开状态仍与原行关联
  const {
    clearColumnFilters,
    clearColumnSizing,
    clearExpanded,
    clearGlobalFilter,
    clearGrouping,
    clearRowPinning,
    clearRowSelection,
    clearSorting,
    expanded,
    grouping,
    layout,
    table,
    setPagination,
  } = useDataTable<SandboxUser>({
    tableKey: PLAYGROUND_TABLE_KEY.SHARED_PLAYGROUND_TABLE,
    data: mockRows,
    columns,
    showIndex,
    enableColumnFilters: showColumnFilters,
    paginationMode: 'client',
    getRowCanExpand: () => true,
    enableGrouping: true,
    enableRowPinning: true,
    enableRowSelection: true,
    initialColumnPinning: { end: DEFAULT_PINNING_RIGHT },
    initialPagination: { pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE },
    rowId: row => row.id,
  })

  /** 操作记录抽屉 */
  const operationLogSheet = useOperationLogSheet()

  /** 示例表格行操作的配置 */
  const rowActions = createPlaygroundRowActions({
    isPinned: row => !!table.getRow(row.id).getIsPinned(),
    onTogglePin: row => handleTogglePinned(row.id),
    onEdit: row => handleOpenRecord(row.id),
    onOperations: row => handleOpenOperations(row),
  })

  // 左侧配置面板的开关清单，按展示位置分成四组；每个 item 的 model 直接绑开关 ref
  const toggleGroups: ToggleGroup[] = [
    {
      title: '渲染与交互',
      items: [
        {
          key: 'loading',
          label: '加载态',
          description: '覆盖表格加载状态',
          model: isLoading,
        },
        {
          key: 'pagination',
          label: '分页模式',
          description: '切换分页与全量滚动模式',
          model: isPagination,
        },
        {
          key: 'virtualScroll',
          label: '虚拟滚动',
          description: '大数据量场景只渲染可视区域',
          model: virtualScroll,
        },
        {
          key: 'keyboard',
          label: '键盘导航',
          description: '启用方向键、回车、空格快捷操作',
          model: enableKeyboardNavigation,
        },
        {
          key: 'contextMenu',
          label: '右键菜单',
          description: '启用行级右键上下文菜单',
          model: enableRowContextMenu,
        },
        {
          key: 'bulkActions',
          label: '批量操作条',
          description: '选择行后显示底部批量操作',
          model: showBulkActions,
        },
      ],
    },
    {
      title: '列与布局',
      items: [
        {
          key: 'selection',
          label: '多选列',
          description: '展示行选择能力',
          model: showSelection,
        },
        {
          key: 'index',
          label: '序号列',
          description: '展示跨页序号列',
          model: showIndex,
        },
        {
          key: 'columnFilters',
          label: '列过滤',
          description: '展示列头筛选器',
          model: showColumnFilters,
        },
        {
          key: 'rowDrag',
          label: '行拖拽',
          description: '启用当前可视集合排序拖拽',
          model: enableRowDrag,
        },
        {
          key: 'columnDrag',
          label: '列拖拽',
          description: '启用表头列顺序拖拽',
          model: enableColumnDrag,
        },
      ],
    },
    {
      title: '表格外观',
      items: [
        {
          key: 'striped',
          label: '斑马纹',
          description: '切换表格条纹背景',
          model: isStriped,
        },
        {
          key: 'border',
          label: '边框',
          description: '切换外框与单元格分隔线',
          model: hasBorder,
        },
        {
          key: 'footer',
          label: '页脚聚合',
          description: '展示平均值与汇总统计',
          model: showFooter,
        },
        {
          key: 'globalFilter',
          label: '全局搜索',
          description: '展示顶部搜索输入区',
          model: showGlobalFilter,
        },
      ],
    },
    {
      title: '工具栏能力',
      items: [
        {
          key: 'toolbarColumnToggle',
          label: '列设置',
          description: '展示列显隐与列顺序面板',
          model: showToolbarColumnToggle,
        },
        {
          key: 'toolbarRefresh',
          label: '刷新按钮',
          description: '展示刷新入口',
          model: showToolbarRefresh,
        },
        {
          key: 'toolbarClearFilters',
          label: '清筛选',
          description: '展示清空筛选入口',
          model: showToolbarClearFilters,
        },
        {
          key: 'toolbarExpandToggle',
          label: '展开切换',
          description: '展示全部展开/折叠入口',
          model: showToolbarExpandToggle,
        },
      ],
    },
  ]

  /** 实际使用的虚拟滚动阈值 */
  const effectiveVirtualThreshold = computed(() => virtualThreshold.value[0] ?? DEFAULT_VIRTUAL_THRESHOLD)

  /** 实际使用的预渲染行数 */
  const effectiveVirtualOverscan = computed(() => virtualOverscan.value[0] ?? DEFAULT_VIRTUAL_OVERSCAN)

  /** 虚拟滚动配置；开启后还需满足组件内部的行数阈值才会启用 */
  const virtualConfig = computed<DataTableVirtualScrollConfig>(() => ({
    enabled: virtualScroll.value,
    gt: effectiveVirtualThreshold.value,
    estimatedSize: estimatedSizeMap[size.value],
    overscan: effectiveVirtualOverscan.value,
  }))

  /** 当前筛选结果中已选中的行数 */
  const selectedCount = computed(() => table.getFilteredSelectedRowModel().rows.length)

  /** 筛选后剩余的总行数 */
  const filteredCount = computed(() => table.getFilteredRowModel().rows.length)

  /** 当前页实际渲染的行数 */
  const renderedCount = computed(() => table.getRowModel().rows.length)

  /** 固定在顶部的行数 */
  const topPinnedCount = computed(() => table.getTopRows().length)

  /** 固定在底部的行数 */
  const bottomPinnedCount = computed(() => table.getBottomRows().length)

  /** 当前展开的行数 */
  const expandedCount = computed(() => Object.keys(expanded.value).length)

  /** 当前分页模式的展示文字 */
  const paginationModeLabel = computed(() => (isPagination.value ? '分页模式' : '全量滚动模式'))

  /** 当前列表渲染模式的展示文字 */
  const visibleModeLabel = computed(() => (virtualScroll.value ? '长列表压测' : '常规渲染'))

  /** 当前分组方式的展示文字 */
  const activeGroupingLabel = computed(() => getGroupByLabel(groupBy.value))

  /** 已启用的工具栏操作数量 */
  const toolbarEnabledCount = computed(() =>
    [
      showToolbarColumnToggle.value,
      showToolbarRefresh.value,
      showToolbarClearFilters.value,
      showToolbarExpandToggle.value,
    ].filter(Boolean).length,
  )

  /** 面板展示的行数、固定状态和模式指标 */
  const summaryMetrics = computed<SummaryMetric[]>(() => [
    {
      key: 'rows',
      label: '总数据量',
      value: mockRows.value.length,
      helper: `${filteredCount.value} 条命中过滤条件`,
    },
    {
      key: 'selected',
      label: '当前已选',
      value: selectedCount.value,
      helper: showSelection.value ? '支持批量操作与跨列选择测试' : '已关闭多选列',
    },
    {
      key: 'expanded',
      label: '展开详情',
      value: expandedCount.value,
      helper: `${topPinnedCount.value} 顶部置顶 / ${bottomPinnedCount.value} 底部置顶`,
    },
    {
      key: 'rendered',
      label: '当前渲染',
      value: renderedCount.value,
      helper: `${paginationModeLabel.value} · ${visibleModeLabel.value}`,
    },
  ])

  /**
   * 默认固定列：起始侧按当前开关包含拖拽、选择和序号列，结束侧固定操作列
   * 每次调用都会读取开关的最新值
   *
   * @returns 当前设置下左右两侧需要固定的列 ID
   */
  function createDefaultColumnPinning() {
    return {
      start: [
        ...(enableRowDrag.value
          ? [DRAG_COLUMN_ID]
          : []),
        ...(showSelection.value
          ? [SELECTION_COLUMN_ID]
          : []),
        ...(showIndex.value
          ? [INDEX_COLUMN_ID]
          : []),
      ],
      end: DEFAULT_PINNING_RIGHT,
    }
  }

  /**
   * 更新实验台右上角显示的最近一次交互记录
   * @param message 要显示的操作结果
   */
  function setLastInteraction(message: string) {
    lastInteraction.value = message
  }

  /** 记录表格刷新示例并显示操作成功提示 */
  function handleRefresh() {
    setLastInteraction(`刷新演示数据：当前共 ${filteredCount.value} 条过滤结果`)
    toast.info(t('page.playground.table.refreshed'))
  }

  /**
   * 清掉表格的全部运行状态：筛选、排序、选择、展开、置顶、分组和列布局；
   * 最后清空持久化缓存，否则刷新页面时旧布局又会被还原回来
   */
  function handleResetTableState() {
    clearColumnFilters()
    clearGlobalFilter()
    clearSorting()
    clearRowSelection()
    clearExpanded()
    clearRowPinning()
    clearGrouping()
    clearColumnSizing()
    groupBy.value = 'none'
    table.setColumnOrder([])
    table.setColumnVisibility({})
    table.setColumnPinning(createDefaultColumnPinning())
    layout?.clear()
    setLastInteraction('已重置筛选、排序、选择、展开、置顶与列布局')
    toast.success(t('page.playground.table.reset'))
  }

  /** 把面板上所有开关和参数恢复成默认值，再顺带重置一次表格状态 */
  function handleResetPlayground() {
    isLoading.value = false
    showSelection.value = true
    showIndex.value = true
    isStriped.value = true
    hasBorder.value = true
    isPagination.value = true
    virtualScroll.value = false
    showColumnFilters.value = true
    showFooter.value = true
    enableKeyboardNavigation.value = true
    enableRowDrag.value = false
    enableColumnDrag.value = false
    enableRowContextMenu.value = true
    showGlobalFilter.value = true
    showBulkActions.value = true
    showToolbarColumnToggle.value = true
    showToolbarRefresh.value = true
    showToolbarClearFilters.value = true
    showToolbarExpandToggle.value = true
    size.value = 'md'
    pageSize.value = DEFAULT_PAGE_SIZE
    virtualThreshold.value = [DEFAULT_VIRTUAL_THRESHOLD]
    virtualOverscan.value = [DEFAULT_VIRTUAL_OVERSCAN]
    handleResetTableState()
    setLastInteraction('已恢复 Playground 默认配置')
  }

  /**
   * 在记录页打开演示用户，每个 ID 对应一个页签；默认打开新建页
   * @param id 演示用户 ID，默认为新建标记
   */
  function handleOpenRecord(id: string = RECORD_NEW_ID) {
    setLastInteraction(id === RECORD_NEW_ID
      ? '在记录页新建演示用户'
      : `在记录页打开：#${id}`)
    void navigateTo(`${recordBasePath}/${id}`)
  }

  /**
   * 在抽屉中查看演示用户的操作记录
   * @param row 演示用户
   */
  function handleOpenOperations(row: SandboxUser) {
    setLastInteraction(`查看操作记录：${row.name}`)
    operationLogSheet.show(row.id, row.name)
  }

  /**
   * 记录鼠标点击的演示用户行
   * @param row 当前表格行
   */
  function handleRowClick(row: SandboxUser) {
    setLastInteraction(`点击行：#${row.id} · ${row.name}`)
  }

  /**
   * 记录通过键盘激活的演示用户行
   * @param row 当前表格行
   */
  function handleRowActivate(row: SandboxUser) {
    setLastInteraction(`键盘激活：#${row.id} · ${row.name}`)
  }

  /**
   * 行内编辑提交示例：只接受合法数字，直接修改内存中的行数据
   * 真实业务应在这里调用接口
   *
   * @param row 正在编辑的演示数据
   * @param value 当前输入或选择的值
   */
  function handleScoreCommit(row: SandboxUser, value: string | number) {
    const parsed = Number(value)

    if (!Number.isFinite(parsed)) {
      return
    }

    row.score = parsed
    setLastInteraction(`已修改 ${row.name} 的评分为 ${parsed}`)
    toast.success(t('page.playground.table.scoreUpdated', { name: row.name, score: parsed }))
  }

  /**
   * 按当前页范围替换拖拽后的行顺序，全量滚动模式按第零页处理
   *
   * @param rows 拖动完成后当前页的行顺序
   */
  function handleRowOrderUpdate(rows: SandboxUser[]) {
    const { pageIndex, pageSize: currentPageSize } = table.atoms.pagination.get()

    const start = pageIndex * currentPageSize

    const nextRows = mockRows.value.slice()

    nextRows.splice(start, rows.length, ...rows)
    mockRows.value = nextRows
    setLastInteraction(`已更新当前集合的行顺序，共 ${rows.length} 行`)
  }

  /**
   * 将指定演示用户行置顶、置底或取消置顶
   * @param rowId 目标表格行 ID
   * @param position 固定到顶部、底部或取消固定
   */
  function handlePinRow(rowId: string, position: 'top' | 'bottom' | false) {
    // rowId 来自当前表格行，getRow 返回的行可以直接使用
    const row = table.getRow(rowId)

    row.pin(position)

    const positionLabel = position === false
      ? '取消置顶'
      : position === 'top'
        ? '置顶到顶部'
        : '置顶到底部'

    setLastInteraction(`${positionLabel}：#${rowId}`)
  }

  /**
   * 在置顶到顶部和取消置顶之间切换指定演示用户行
   * @param rowId 目标表格行 ID
   */
  function handleTogglePinned(rowId: string) {
    const row = table.getRow(rowId)

    const wasPinned = !!row.getIsPinned()

    row.pin(wasPinned ? false : 'top')
    setLastInteraction(`${wasPinned ? '取消置顶' : '置顶到顶部'}：#${rowId}`)
  }

  /**
   * 切换指定演示用户行的详情展开状态
   * @param rowId 目标表格行 ID
   */
  function handleToggleExpanded(rowId: string) {
    const row = table.getRow(rowId)

    row.toggleExpanded()
    setLastInteraction(`${row.getIsExpanded()
      ? '展开'
      : '折叠'}详情：#${rowId}`)
  }

  /** 展开当前过滤结果中的前三行详情 */
  function handleExpandFirstRows() {
    table.getRowModel().rows.slice(0, 3).forEach(row => row.toggleExpanded(true))
    setLastInteraction('已展开当前结果集前 3 行详情')
  }

  /** 清除当前表格顶部和底部的全部置顶行 */
  function handleClearPinnedRows() {
    [
      ...table.getTopRows(),
      ...table.getBottomRows(),
    ].forEach(row => row.pin(false))
    setLastInteraction('已清空顶部与底部置顶行')
  }

  /**
   * 批量置顶针对的是过滤后仍然选中的行，被筛掉的选中行不参与
   *
   * @param position 批量移动到的目标位置
   */
  function handleBulkPin(position: 'top' | 'bottom' | false) {
    const rows = table.getFilteredSelectedRowModel().rows

    if (rows.length === 0) {
      toast.warning(t('page.playground.table.selected'))
      return
    }

    rows.forEach(row => row.pin(position))

    const label = position === false
      ? '取消置顶'
      : position === 'top'
        ? '批量置顶到顶部'
        : '批量置顶到底部'

    setLastInteraction(`${label}：共 ${rows.length} 行`)
  }

  // 全量模式按数据总数设置 pageSize，分页模式使用面板值
  // 模式、页大小或数据量变化时回到首页，普通翻页不触发此侦听
  watchEffect(() => {
    setPagination({
      pageIndex: 0,
      pageSize: isPagination.value ? pageSize.value : mockRows.value.length,
    })
  })

  // 将选择同步到 grouping，先清空共用的展开状态，避免残留旧分组
  watchEffect(() => {
    grouping.value = groupBy.value === 'none'
      ? []
      : [groupBy.value]
    clearExpanded()
    setLastInteraction(`分组方式切换为：${getGroupByLabel(groupBy.value)}`)
  })

  // 系统列开关变化后更新固定列，关闭多选时同时清空已选行
  watch([enableRowDrag, showSelection, showIndex], () => {
    table.setColumnPinning(createDefaultColumnPinning())

    if (!showSelection.value) {
      clearRowSelection()
    }
  }, { flush: 'post' })

  return {
    activeGroupingLabel,
    enableColumnDrag,
    enableKeyboardNavigation,
    enableRowContextMenu,
    enableRowDrag,
    groupBy,
    grouping,
    handleBulkPin,
    handleClearPinnedRows,
    handleExpandFirstRows,
    handleOpenOperations,
    handleOpenRecord,
    handlePinRow,
    handleRefresh,
    handleResetPlayground,
    handleResetTableState,
    handleRowActivate,
    handleRowClick,
    handleRowOrderUpdate,
    handleScoreCommit,
    handleToggleExpanded,
    handleTogglePinned,
    hasBorder,
    isLoading,
    isPagination,
    isStriped,
    lastInteraction,
    mockRows,
    operationLogSheet,
    pageSize,
    paginationModeLabel,
    renderedCount,
    rowActions,
    selectedCount,
    showBulkActions,
    showColumnFilters,
    showFooter,
    showGlobalFilter,
    showIndex,
    showSelection,
    showToolbarClearFilters,
    showToolbarColumnToggle,
    showToolbarExpandToggle,
    showToolbarRefresh,
    size,
    summaryMetrics,
    table,
    toggleGroups,
    toolbarEnabledCount,
    topPinnedCount,
    bottomPinnedCount,
    virtualConfig,
    virtualOverscan,
    virtualScroll,
    virtualThreshold,
    visibleModeLabel,
  }
}
