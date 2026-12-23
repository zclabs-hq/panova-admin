import type { TenantResult } from '@panova/framework/service/api'
import { useDeleteAction } from '@panova/framework/composables/table-page'
import { fetchTenantDelete } from '@panova/framework/service/api'
import { useI18n } from 'vue-i18n'

interface TenantDeleteOptions {
  refreshList: () => Promise<void>
  onDeleted?: () => void | Promise<void>
}

/**
 * 租户删掉后先退出它的详情，再刷新搜索结果，避免页面继续拿旧 ID 查数据
 *
 * @param options 删除成功后的清理与刷新回调
 * @returns 租户删除确认弹窗的状态和操作方法
 */
export function useTenantDelete(options: TenantDeleteOptions) {
  const { t } = useI18n()

  return useDeleteAction<TenantResult>({
    api: fetchTenantDelete,
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.tenant'),
      name: row?.name ?? '',
    }),
    onSuccess: async () => {
      await options.onDeleted?.()
      await options.refreshList()
    },
  })
}
