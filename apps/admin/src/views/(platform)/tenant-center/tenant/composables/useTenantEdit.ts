import type { TenantResult } from '@panova/framework/service/api'
import type { TenantFormValue } from '../shared'
import { useFormAction } from '@panova/framework/composables/table-page'
import {
  fetchTenantById,
  fetchTenantCreate,
  fetchTenantUpdate,
} from '@panova/framework/service/api'
import {
  buildTenantCreateParams,
  buildTenantUpdateParams,
} from '../shared'

interface TenantEditOptions {
  refreshList: () => Promise<void>
  refreshRecord: () => Promise<void>
  selectTenant: (id: string) => Promise<unknown> | unknown
}

/**
 * 新租户开通成功后进入详情页；编辑现有租户后留在当前页面刷新数据
 *
 * @param options 列表刷新、详情刷新与选中新租户的回调
 * @returns 租户新增、编辑抽屉需要的状态和操作
 */
export function useTenantEdit(options: TenantEditOptions) {
  // 创建接口只回一个 ID，先记下来；公共成功回调靠它区分这次是新建还是编辑
  let createdTenantId: Nullable<string> = null

  const form = useFormAction<TenantResult, TenantFormValue>({
    create: async (value) => {
      createdTenantId = null
      createdTenantId = await fetchTenantCreate(buildTenantCreateParams(value))
    },
    update: (row, value) => fetchTenantUpdate(buildTenantUpdateParams(value, row)),
    onSuccess: async () => {
      await options.refreshList()
      if (createdTenantId) {
        await options.selectTenant(createdTenantId)
        createdTenantId = null
        return
      }
      await options.refreshRecord()
    },
  })

  /**
   * 打开编辑前读取最新配额和版本，避免覆盖详情页的单独调整
   * @param row 当前记录
   */
  async function handleOpenEditSheet(row: TenantResult) {
    await form.handleOpenEditSheetAfterFetch(() => fetchTenantById(row.id), detail => form.handleOpenEditSheet(detail))
  }
  return { ...form, handleOpenEditSheet }
}
