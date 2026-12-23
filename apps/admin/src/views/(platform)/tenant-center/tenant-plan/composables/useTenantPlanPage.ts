import type { TenantPlanResult, TenantPlanSearchParams } from '@panova/framework/service/api'
import type { TenantPlanFormValues } from '../shared'
import { useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { withVersion } from '@panova/framework/lib/version'
import { fetchTenantMenuAssignableTree, fetchTenantPlanById, fetchTenantPlanCreate, fetchTenantPlanDelete, fetchTenantPlanPage, fetchTenantPlanUpdate } from '@panova/framework/service/api'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildTenantPlanParams } from '../shared'
import { createTenantPlanRowActions } from '../table/actions'
import { createTenantPlanColumns } from '../table/columns'

/** 套餐查询、维护和菜单模板 */
export function useTenantPlanPage() {
  const { t } = useI18n()

  const status = useDict(DICT_TYPE.COMMON_STATUS)

  const page = useTablePage<TenantPlanResult, TenantPlanFormValues, TenantPlanSearchParams>({
    table: {
      tableKey: TABLE_KEY.PLATFORM_TENANT_PLAN,
      fetchPage: fetchTenantPlanPage,
      columns: computed(() => createTenantPlanColumns(t, status)),
      defaultSearchParams: () => ({ name: '' }),
    },
    form: {
      create: value => fetchTenantPlanCreate(buildTenantPlanParams(value)),
      update: (row, value) => fetchTenantPlanUpdate({
        ...buildTenantPlanParams(value),
        ...withVersion(row),
      }),
    },
    remove: {
      api: fetchTenantPlanDelete,
      message: row => t('common.deleteConfirm', {
        target: t('tenantPlan.entity'),
        name: row?.name ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('tenantPlan.entity'),
      }),
    },
  })

  const menus = useQuery({
    queryKey: [
      'platform',
      'tenant',
      'module',
      'assignable-tree',
    ],
    queryFn: fetchTenantMenuAssignableTree,
    enabled: page.form.open,
  })

  /**
   * 编辑前获取最新版本
   * @param row 当前记录
   */
  async function handleEdit(row: TenantPlanResult) {
    await page.form.handleOpenEditSheetAfterFetch(() => fetchTenantPlanById(row.id), detail => page.form.handleOpenEditSheet(detail))
  }

  return {
    page,
    menus,
    rowActions: computed(() => createTenantPlanRowActions(t, {
      onEdit: handleEdit,
      onDelete: page.remove.handleOpenDialog,
    })),
  }
}
export type UseTenantPlanPageReturn = ReturnType<typeof useTenantPlanPage>
