import type { TourDefinition } from './types'
import { getStructuredSlotDefinitions } from '@panova/kit'
import { dashboardTour } from './definitions/dashboard'
import { dataTableTour } from './definitions/data-table'
import { navigationTour } from './definitions/navigation'
import { shellTour } from './definitions/shell'

/** 宿主导览，导览菜单按这里的顺序列出；新增导览在 `definitions/` 写定义后登记到这里 */
const HOST_TOURS: readonly TourDefinition[] = [
  shellTour,
  navigationTour,
  dashboardTour,
  dataTableTour,
]

/**
 * 宿主导览在前，已启用插件通过 `shell:tour` 登记的导览按 `order` 接在后面
 *
 * @returns 全部可用的导览定义
 */
export function getTours(): TourDefinition[] {
  return [
    ...HOST_TOURS,
    ...getStructuredSlotDefinitions('shell:tour'),
  ]
}
