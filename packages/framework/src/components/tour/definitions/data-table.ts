import type { DriveStep } from 'driver.js'
import type { TourDefinition } from '../types'
import { TableProperties } from '@lucide/vue'
import { tourStep } from '@panova/framework/composables/usePageTour'
import { TOUR_ANCHOR } from '@panova/framework/constants/tour'
import { t } from '@panova/framework/locales'
import { joinHints } from './hints'
import { visiblePageTarget } from './page-target'

/** 第一行数据，表头和单元格步骤都从这里取目标 */
const FIRST_ROW = 'tr[data-row-id]'

/**
 * 生成一个步骤，页面上没有对应区域时返回空
 *
 * @param element 目标选择器
 * @param titleKey 标题文案键
 * @param description 说明
 * @returns 步骤数组，便于直接展开
 */
function stepIf(element: string | undefined, titleKey: string, description: string): DriveStep[] {
  return element
    ? [
        tourStep(element, t(titleKey), description),
      ]
    : []
}

/**
 * 表头步骤：指向第一个可排序的列，没有时指向第一个可调宽的业务列，说明按整张表实际开启的功能拼出
 *
 * @returns 表头步骤，表格没有可操作的表头时为空
 */
function headerStep(): DriveStep[] {
  const element = visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT, 'th[aria-sort]')
    ?? visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT, 'th:not([data-column-kind]):has([data-column-resize])')

  const head = element && document.querySelector(element)?.closest('thead')

  if (!element || !head)
    return []

  const hints: string[] = []

  if (head.querySelector('th[aria-sort]'))
    hints.push(t('dataTable.tour.headerSort'))
  if (head.querySelector('[data-column-resize]'))
    hints.push(t('dataTable.tour.headerResize'))
  if (head.querySelector('th[draggable="true"]'))
    hints.push(t('dataTable.tour.headerDrag'))
  if (head.querySelector('th button[aria-pressed]'))
    hints.push(t('dataTable.tour.headerFilter'))
  return stepIf(element, 'dataTable.tour.headerTitle', joinHints(hints))
}

/**
 * 行操作步骤：指向第一行的操作列，有「更多」菜单时补充说明
 *
 * @returns 行操作步骤，表格没有操作列时为空
 */
function actionsStep(): DriveStep[] {
  const element = visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT, `${FIRST_ROW} td[data-column-kind="actions"]`)

  if (!element)
    return []

  const hints = [
    t('dataTable.tour.actions'),
  ]

  if (document.querySelector(element)?.querySelector('[aria-haspopup="menu"]'))
    hints.push(t('dataTable.tour.actionsMore'))
  hints.push(t('dataTable.tour.actionsDisabled'))
  return stepIf(element, 'dataTable.tour.actionsTitle', joinHints(hints))
}

/** 表格操作：当前页面有列表时列在导览菜单的「本页」下，按页面从上到下介绍筛选、工具栏、表头、行和分页，表格没开的功能跳过 */
export const dataTableTour: TourDefinition = {
  id: 'data-table',
  titleKey: 'dataTable.tour.title',
  icon: TableProperties,
  scope: 'page',
  available: () => visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT) !== undefined,
  steps: () => [
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_FILTER), 'dataTable.tour.filterTitle', t('dataTable.tour.filter')),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_SEARCH), 'dataTable.tour.searchTitle', t('dataTable.tour.search')),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_FILTER_TOOLS), 'dataTable.tour.filterToolsTitle', t('dataTable.tour.filterTools')),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_COLUMNS), 'dataTable.columnSettings', t('dataTable.tour.columns')),
    ...headerStep(),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT, `${FIRST_ROW} td[data-column-kind="selection"]`), 'dataTable.tour.selectionTitle', t('dataTable.tour.selection')),
    ...actionsStep(),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_CONTENT, `${FIRST_ROW} td:not([data-column-kind])`), 'dataTable.tour.contextMenuTitle', t('dataTable.tour.contextMenu')),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_PAGINATION), 'dataTable.tour.paginationTitle', t('dataTable.tour.pagination')),
    ...stepIf(visiblePageTarget(TOUR_ANCHOR.TABLE_MAXIMIZE), 'dataTable.tour.maximizeTitle', t('dataTable.tour.maximize')),
  ],
}
