import type { FormAction } from '@panova/framework/composables/table-page'
import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { SalesOrderResult } from '#/service/api'
import type { SalesOrderFormValues } from '../shared/sales-order-form'
import { findPrimary } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ref } from 'vue'
import { createDefaultSalesOrderForm, pickSalesOrderForm } from '../shared/sales-order-form'

/**
 * 按当前编辑模式生成表单初值，新增归属在每次打开时读取当前身份
 *
 * @param form 页面提供的新增或编辑上下文
 * @param customFieldDefs 当前可见的自定义字段定义
 * @param fieldPermissions 当前表格生效的字段权限索引
 * @returns 供表单创建和重新打开时调用的初值工厂
 */
export function useSalesOrderFormDefaults(
  form: FormAction<SalesOrderResult, SalesOrderFormValues>,
  customFieldDefs: Ref<readonly TableCustomFieldResult[]> = ref([]),
  fieldPermissions?: Ref<IndexedTableFieldPermissions>,
) {
  /** 当前用户主部门及其所属组织，切换身份后重新读取 */
  const authStore = useAuthStore()

  /** 编辑时保留记录原归属，新增时把当前主部门和可编辑必填布尔默认值注入默认值工厂 */
  function buildDefault() {
    return form.mode.value === 'edit' && form.row.value
      ? pickSalesOrderForm(form.row.value, customFieldDefs.value, fieldPermissions?.value)
      : createDefaultSalesOrderForm(findPrimary(authStore.depts), customFieldDefs.value, fieldPermissions?.value)
  }

  return buildDefault
}
