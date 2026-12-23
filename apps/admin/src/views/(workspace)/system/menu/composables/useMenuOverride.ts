import type { SysMenuResult } from '@panova/framework/service/api'
import type { MenuOverrideFormValues } from '../shared/override-form'
import { useFormAction } from '@panova/framework/composables/table-page'
import { t } from '@panova/framework/locales'
import { fetchTenantMenuOverride } from '@panova/framework/service/api'
import { isNotNil } from 'es-toolkit'
import { buildOverrideParams } from '../shared/override-form'

/** 默认刷新占位，绑定菜单树前保存成功无需额外动作 */
async function noopReload() {}

/**
 * 节点带租户菜单关系时允许打开覆写表单
 * @param menu 待判断是否有租户菜单关系的节点
 */
function canOverride(menu: SysMenuResult): boolean {
  return isNotNil(menu.tenantMenu)
}

/**
 * 租户菜单显示配置直接读取菜单树节点上的 tenantMenu 关系子对象，
 * 供行内「显示配置」按钮回显与提交覆写，不再额外请求显示清单
 *
 * @returns 覆写表单抽屉状态与打开/判定方法
 */
export function useMenuOverride() {
  let reload: () => Promise<void> = noopReload

  /** 只更新已有租户菜单显示配置的表单抽屉 */
  const form = useFormAction<SysMenuResult, MenuOverrideFormValues>({
    // 显示配置只做覆写，没有新增；create 不会被调用，仅为满足接口签名
    create: () => Promise.reject(new Error(t('page.system.menu.overrideCreateUnsupported'))),
    update: (row, value) => {
      if (!row.tenantMenu) {
        return Promise.reject(new Error(t('page.system.menu.overrideMissing')))
      }
      return fetchTenantMenuOverride(buildOverrideParams(row, row.tenantMenu, value))
    },
    onSuccess: () => reload(),
  })

  /**
   * 打开某菜单的显示配置抽屉，用已开通菜单的覆写记录回填
   *
   * @param menu 菜单管理树节点
   */
  function openOverride(menu: SysMenuResult) {
    if (canOverride(menu)) {
      form.handleOpenEditSheet(menu)
    }
  }

  /**
   * 绑定菜单树刷新方法，覆写保存后重新获取同一棵管理树
   * @param handler 覆写保存后重新加载菜单树的回调
   */
  function bindReload(handler: () => Promise<void>) {
    reload = handler
  }

  return {
    form,
    canOverride,
    openOverride,
    bindReload,
  }
}
