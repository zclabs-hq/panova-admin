import type { SysOrgStatusImpactResult, SysOrgTreeResult } from '@panova/framework/service/api'
import type { OrgFormValues } from '../shared/org-form'
import type { CascadeStatusExtras } from './useCascadeStatus'
import { useDeleteAction, useFormAction } from '@panova/framework/composables/table-page'
import { fetchOrgById, fetchOrgDisableImpact, fetchOrgEnableImpact } from '@panova/framework/service/api'
import { useI18n } from 'vue-i18n'
import { useCascadeStatus } from './useCascadeStatus'

interface UseOrgOperateOptions {
  createOrg: (value: OrgFormValues) => Promise<void>
  updateOrg: (row: SysOrgTreeResult, value: OrgFormValues, cascade: boolean) => Promise<void>
  deleteOrg: (row: SysOrgTreeResult) => Promise<void>
}

/**
 * 处理组织的新增、编辑和删除；操作成功后由调用方同步更新组织树
 *
 * @param options 组织的新增、更新和删除方法；这些方法也会在保存后刷新组织树
 * @returns 组织表单抽屉、删除确认与配套的触发方法
 */
export function useOrgOperate(options: UseOrgOperateOptions) {
  const { t } = useI18n()

  // 组织新增和编辑共用这个抽屉，保存后由 createOrg / updateOrg 刷新组织树
  const form = useFormAction<SysOrgTreeResult, OrgFormValues, CascadeStatusExtras>({
    create: value => options.createOrg(value),
    update: (row, value, extras) => options.updateOrg(row, value, extras.cascade ?? false),
  })

  /**
   * 按需要一并处理的下级组织和部门数量选择提醒文案
   *
   * @param name 组织名称
   * @param impact 状态与目标不同的下级数量
   * @param enabling 是否从停用改为启用
   * @returns 没有需要一并处理的下级时返回 null
   */
  function buildImpactMessage(name: string, impact: SysOrgStatusImpactResult, enabling: boolean): Nullable<string> {
    const { childOrgCount: orgCount, deptCount } = impact

    if (orgCount > 0 && deptCount > 0) {
      return enabling
        ? t('page.system.org.cascadeEnableOrgsAndDepts', { name, orgCount, deptCount })
        : t('page.system.org.cascadeDisableOrgsAndDepts', { name, orgCount, deptCount })
    }
    if (orgCount > 0) {
      return enabling
        ? t('page.system.org.cascadeEnableOrgs', { name, orgCount })
        : t('page.system.org.cascadeDisableOrgs', { name, orgCount })
    }
    if (deptCount > 0) {
      return enabling
        ? t('page.system.org.cascadeEnableDepts', { name, deptCount })
        : t('page.system.org.cascadeDisableDepts', { name, deptCount })
    }
    return null
  }

  // 停用组织时必须确认一并停用启用的下级，启用时可选择是否一并启用停用的下级
  const cascadeStatus = useCascadeStatus({
    form,
    describeImpact: async (row, enabling) => {
      const impact = enabling
        ? await fetchOrgEnableImpact(row.id)
        : await fetchOrgDisableImpact(row.id)

      return buildImpactMessage(row.name, impact, enabling)
    },
  })

  // 删除接口需要完整的当前行，而不是 ID 数组；删除函数通过闭包读取当前行
  let pendingRow: Nullable<SysOrgTreeResult> = null

  /** 删除组织的确认与请求流程 */
  const remove = useDeleteAction<SysOrgTreeResult>({
    api: async () => {
      if (pendingRow) {
        await options.deleteOrg(pendingRow)
        pendingRow = null
      }
    },
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.org'),
      name: row?.name ?? '',
    }),
  })

  /**
   * 打开删除确认，并记住要删除的这一行，确认后再调用接口
   *
   * @param row 要删除的组织
   */
  function handleOpenDeleteDialog(row: SysOrgTreeResult) {
    pendingRow = row
    remove.handleOpenDialog(row)
  }

  /**
   * 编辑前重新读取详情，提交时带上最新版本号；父节点沿用树上的选择
   *
   * @param node 要编辑的组织节点
   * @param parent 树上的父节点，用于表单推导层级，顶级组织传 null
   */
  async function handleEdit(node: SysOrgTreeResult, parent: Nullable<SysOrgTreeResult> = null) {
    await form.handleOpenEditSheetAfterFetch(
      () => fetchOrgById(node.id),
      detail => form.handleOpenEditSheet(detail, parent),
    )
  }

  return {
    form,
    cascadeStatus,
    remove,
    handleOpenDeleteDialog,
    handleEdit,
  }
}
