import type { ConfirmDialogContext } from '@panova/framework/components/form'
import type { WorkspaceType } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { SysMenuResult } from '@panova/framework/service/api'
import { isCrossDomain, isTenantAssignable, WORKSPACE_TYPE } from '@panova/framework/enums'
import { TONE_CLASS } from '@panova/ui/lib/tone'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { normalizeMenuDomains } from '../shared/menu-domain'

/** 菜单所属后台的筛选页签 */
export type MenuDomainTab = 'all' | 'platform-only' | 'tenant-assignable' | 'cross-domain'

export interface MenuDomainOption {
  value: WorkspaceType
  labelKey: string
  badgeClass: string
}

interface MenuDomainTabOption {
  value: MenuDomainTab
  labelKey: string
}

/** 平台和租户可用范围的标签与徽标样式 */
export const MENU_DOMAIN_OPTIONS: MenuDomainOption[] = [
  {
    value: WORKSPACE_TYPE.PLATFORM,
    labelKey: 'page.system.menu.domainPlatform',
    badgeClass: TONE_CLASS.primary,
  },
  {
    value: WORKSPACE_TYPE.TENANT,
    labelKey: 'page.system.menu.domainTenant',
    badgeClass: TONE_CLASS.success,
  },
]

/** 菜单列表按可用范围筛选的页签 */
export const MENU_DOMAIN_TAB_OPTIONS: MenuDomainTabOption[] = [
  { value: 'all', labelKey: 'common.all' },
  { value: 'platform-only', labelKey: 'page.system.menu.domainTabPlatformOnly' },
  { value: 'tenant-assignable', labelKey: 'page.system.menu.domainTabTenantAssignable' },
  { value: 'cross-domain', labelKey: 'page.system.menu.domainTabCrossDomain' },
]

/**
 * 勾选或取消一个可用范围，返回去重后的新数组，不修改原数组
 *
 * @param domains 当前已勾选的范围值
 * @param domain 本次操作的范围
 * @param checked true 为勾选，false 为取消勾选
 * @returns 更新并去重后的可用范围
 */
export function toggleMenuDomain(domains: number[], domain: WorkspaceType, checked: boolean): number[] {
  const next = new Set(normalizeMenuDomains(domains))

  if (checked) {
    next.add(domain)
  }
  else {
    next.delete(domain)
  }
  return normalizeMenuDomains(Array.from(next))
}

/**
 * 找出缩减的菜单可用范围，关闭已开通的租户菜单前需确认
 *
 * @param prev 编辑前的范围值
 * @param next 表单提交的范围值
 * @returns 被删除的范围，为空表示没有缩减，无需确认
 */
export function detectDomainNarrow(prev: number[], next: number[]): WorkspaceType[] {
  const nextSet = new Set(normalizeMenuDomains(next))

  return MENU_DOMAIN_OPTIONS
    .map(option => option.value)
    .filter(domain => normalizeMenuDomains(prev).includes(domain) && !nextSet.has(domain))
}

/**
 * 获取菜单可用范围的完整文案键
 *
 * @param domain 菜单可用范围编码
 * @returns 对应的完整文案键
 */
export function getMenuDomainLabelKey(domain: number): string {
  if (domain === WORKSPACE_TYPE.PLATFORM) {
    return 'page.system.menu.domainPlatform'
  }
  if (domain === WORKSPACE_TYPE.TENANT) {
    return 'page.system.menu.domainTenant'
  }
  return 'page.system.menu.domainUnknown'
}

/**
 * 获取菜单可用范围徽标的语义化样式
 *
 * @param domain 菜单可用范围编码
 * @returns 对应的徽标样式类名
 */
export function getMenuDomainBadgeClass(domain: number): string {
  return MENU_DOMAIN_OPTIONS.find(option => option.value === domain)?.badgeClass
    ?? TONE_CLASS.muted
}

/**
 * 把范围值拼成「平台后台、租户后台」这样的展示文案，用于确认弹窗
 *
 * @param domains 需要展示的范围值
 * @param t i18n 翻译函数
 * @returns 按当前语言的列表分隔符连接的范围名称
 */
export function formatMenuDomainNames(domains: number[], t: I18nFn): string {
  return normalizeMenuDomains(domains)
    .map(domain => t(getMenuDomainLabelKey(domain), { value: domain }))
    .join(t('common.listSeparator'))
}

/**
 * 判断菜单是否只能在平台后台使用，用于“仅平台”筛选页签
 *
 * @param domains 菜单的可用范围
 * @returns 仅含平台范围时为 true
 */
function isPlatformOnly(domains: number[]): boolean {
  const normalized = normalizeMenuDomains(domains)

  return normalized.length === 1 && normalized.includes(WORKSPACE_TYPE.PLATFORM)
}

/**
 * 判断菜单的可用范围是否符合当前筛选条件
 *
 * @param domains 菜单的可用范围，空值按未配置处理
 * @param tab 当前筛选页签
 * @returns 符合页签条件时为 true
 */
function matchMenuDomainTab(domains: Nullish<number[]>, tab: MenuDomainTab): boolean {
  const normalized = normalizeMenuDomains(domains)

  if (tab === 'all') {
    return true
  }
  if (tab === 'platform-only') {
    return isPlatformOnly(normalized)
  }
  if (tab === 'tenant-assignable') {
    return isTenantAssignable(normalized)
  }
  return isCrossDomain(normalized)
}

/**
 * 按可用范围筛选菜单树
 * 符合条件的菜单及其上级目录都会保留，树形层级不会断开
 *
 * @param nodes 待筛选的菜单树
 * @param tab 当前筛选页签，all 时原样返回
 * @returns 保留命中节点及其上级目录的新树
 */
export function filterMenuTreeByDomain(nodes: SysMenuResult[], tab: MenuDomainTab): SysMenuResult[] {
  if (tab === 'all') {
    return nodes
  }

  return nodes.flatMap((node) => {
    const children = filterMenuTreeByDomain(node.children ?? [], tab)

    // 当前菜单符合条件，或下面有符合条件的菜单时，都要保留
    if (matchMenuDomainTab(node.domains, tab) || children.length > 0) {
      return [
        { ...node, children },
      ]
    }
    return []
  })
}

/**
 * 删除菜单的可用范围前先确认，因为这可能同时关闭租户已经开通的菜单
 * 用户确认后才提交之前临时保存的表单内容
 *
 * @param submit 用户确认缩减范围后真正执行的提交函数
 * @returns 确认弹窗的状态，以及打开确认弹窗的方法
 */
export function useMenuDomainEdit<TForm extends { domains: number[] }>(
  submit: (value: TForm) => Promise<void> | void,
) {
  const { t } = useI18n()

  /** 删除可用范围前的确认弹窗 */
  const { state: open, setTrue: showConfirm, setFalse: hideConfirm } = useBoolean()

  // 临时保存表单内容和删除的范围，用户确认或取消后清空
  const pendingValue = shallowRef<Nullable<TForm>>(null)

  /** 本次提交会删除的可用范围 */
  const removedDomains = ref<WorkspaceType[]>([])

  /** 确认弹窗中展示具体被删除的范围 */
  const message = computed(() =>
    t('page.system.menu.domainNarrowConfirm', {
      domains: formatMenuDomainNames(removedDomains.value, t),
    }),
  )

  /**
   * 暂存表单内容并弹出确认框，等待用户决定是否继续提交
   *
   * @param value 待提交的表单内容
   * @param removed 本次被删除的可用范围，用于拼确认文案
   */
  function handleOpenDialog(value: TForm, removed: WorkspaceType[]) {
    pendingValue.value = value
    removedDomains.value = removed
    showConfirm()
  }

  /** 用户确认后先关弹窗、清空暂存，再执行真正的提交 */
  async function confirmSubmit() {
    const value = pendingValue.value

    if (!value) {
      hideConfirm()
      return
    }

    hideConfirm()
    pendingValue.value = null
    removedDomains.value = []
    await submit(value)
  }

  /** 取消范围缩减确认，并清空暂存的表单值 */
  function close() {
    pendingValue.value = null
    removedDomains.value = []
    hideConfirm()
  }

  /** 范围缩减确认弹窗的状态与操作 */
  const confirm: ConfirmDialogContext = {
    open,
    message,
    confirm: confirmSubmit,
    close,
  }

  return {
    handleOpenDialog,
    confirm,
    removedDomains,
  }
}
