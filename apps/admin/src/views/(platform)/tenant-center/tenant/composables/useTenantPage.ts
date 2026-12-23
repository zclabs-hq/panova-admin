import type { TenantAggregateAdminResult, TenantResult } from '@panova/framework/service/api'
import type { TenantTab } from '../shared'
import { useDict } from '@panova/framework/composables/useDict'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { DICT_TYPE } from '@panova/framework/enums'
import { t } from '@panova/framework/locales'
import { fetchTenantAggregate } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, onScopeDispose, ref, watch } from 'vue'
import { TENANT_TABS } from '../shared'
import { createTenantColumns } from '../table/tenant-columns'
import { useTenantDelete } from './useTenantDelete'
import { useTenantEdit } from './useTenantEdit'
import { useTenantModule } from './useTenantModule'
import { useTenantOwnerOptions } from './useTenantOwnerOptions'
import { useTenantPlanOptions } from './useTenantPlanOptions'
import { useTenantResourcesTab } from './useTenantResourcesTab'
import { useTenantSelectList } from './useTenantSelectList'
import { useTenantStatus } from './useTenantStatus'
import { useTenantStorageOptions } from './useTenantStorageOptions'
import { useTenantUserImpersonate } from './useTenantUserImpersonate'
import { useTenantUserTab } from './useTenantUserTab'

/**
 * 租户页：同一路由下先看全宽列表，选中租户后进入详情
 * 选中租户写入路由 state，刷新时还原选择，URL 不携带租户 ID
 *
 * @returns 租户列表、完整详情和页面操作
 */
export function useTenantPage() {
  /** 租户操作权限和平台管理员身份 */
  const authStore = useAuthStore()

  /** 租户详情变更后的缓存失效入口 */
  const queryClient = useQueryClient()

  const { route, router, replaceTo } = useNavigation()

  /** 租户状态字典 */
  const statusDict = useDict(DICT_TYPE.TENANT_STATUS)

  /** 租户分页列表 */
  const list = useTenantSelectList({
    columns: computed(() => createTenantColumns(t, statusDict)),
  })

  /** 具备详情与编辑权限时，才允许进入租户详情页 */
  const canViewTenant = computed(() => authStore.hasPerm('sys:tenant:detail') && authStore.hasPerm('sys:tenant:update'))

  /** 当前用户在租户页可执行的操作 */
  const permissions = {
    detail: canViewTenant,
    create: computed(() => authStore.hasPerm('sys:tenant:create')),
    update: computed(() => authStore.hasPerm('sys:tenant:update')),
    status: computed(() => authStore.hasPerm('sys:tenant:status')),
    delete: computed(() => authStore.hasPerm('sys:tenant:delete')),
    impersonate: computed(() => authStore.hasPerm('platform:impersonate:start')),
    modulePage: computed(() => authStore.hasPerm('sys:tenant-menu:page')),
    moduleActivate: computed(() => authStore.hasPerm('sys:tenant-menu:activate')),
    userPage: computed(() => authStore.hasPerm('sys:tenant-user:user-page')),
    impersonatePage: computed(() => authStore.hasPerm('platform:impersonate:page')),
  }

  /** 详情当前激活的页签 */
  const activeTab = ref<TenantTab>(TENANT_TABS[0])

  // 从当前浏览历史记录恢复租户选择
  const pagePath = route.path

  /** 从当前浏览历史记录读取选中的租户 ID */
  function readSelectedId() {
    const id = router.options.history.state.tenantId

    return typeof id === 'string' && id.length > 0
      ? id
      : null
  }

  const initialId = canViewTenant.value
    ? readSelectedId()
    : null

  /** 详情正在查看的租户 ID，为空时显示列表 */
  const selectedId = ref<Nullable<string>>(initialId)

  // 选择租户后先使用列表快照展示名称和状态，无需等待详情接口返回
  const selectedSnapshot = ref<Nullable<TenantResult>>(null)

  // 更新当前路由 state（replace 不产生历史记录）；仅在选择变化时写入
  watch(selectedId, (id) => {
    const current = readSelectedId()

    if (current === id)
      return

    if (route.path === pagePath) {
      void replaceTo({
        path: pagePath,
        state: { tenantId: id },
        force: true,
      })
    }
  })

  /** 当前浏览历史记录是否写过租户选择；从页签或菜单回到本页时是新记录，不带这个字段 */
  function hasSelectionState() {
    return Object.hasOwn(router.options.history.state, 'tenantId')
  }

  onScopeDispose(router.afterEach((to, _from, failure) => {
    if (failure || to.path !== pagePath)
      return

    // 页签切回或点菜单进入：页面实例被缓存，沿用当前选择并补写到新记录，刷新后仍停在详情
    if (!hasSelectionState()) {
      if (selectedId.value && canViewTenant.value) {
        void replaceTo({
          path: pagePath,
          state: { tenantId: selectedId.value },
          force: true,
        })
      }
      else if (!canViewTenant.value) {
        clearSelection()
      }
      return
    }

    // 浏览器前进后退：按历史记录里保存的选择恢复
    selectedId.value = canViewTenant.value
      ? readSelectedId()
      : null
  }))

  /** 当前租户聚合详情的查询键 */
  const aggregateQueryKey = computed<readonly unknown[]>(() => [
    'platform',
    'tenant',
    'aggregate',
    selectedId.value,
  ])

  /** 当前租户资料、成员和所有者聚合查询 */
  const aggregateQuery = useQuery({
    queryKey: aggregateQueryKey,
    queryFn: () => {
      const id = selectedId.value

      if (!id)
        throw new Error(t('page.system.tenant.missingTenantId'))

      return fetchTenantAggregate(id)
    },
    enabled: computed(() => Boolean(selectedId.value) && canViewTenant.value),
  })

  /** 详情优先，加载前使用列表快照 */
  const tenant = computed<Nullable<TenantResult>>(
    () => aggregateQuery.data.value?.tenant ?? selectedSnapshot.value,
  )

  // 概览和“模块开通”看的是同一份选择，管理员切换页签时不会丢失尚未保存的勾选
  const module = useTenantModule({
    tenantId: () => tenant.value?.id,
    canView: () => permissions.modulePage.value,
    canActivate: () => permissions.moduleActivate.value,
    onSaved: refreshAggregate,
  })

  // 成员页签未打开或缺少查看权限时不请求成员数据，仅加载当前页面所需数据
  const userTab = useTenantUserTab({
    tenantId: () => tenant.value?.id,
    isActive: () => activeTab.value === 'user',
    canView: () => permissions.userPage.value,
  })

  /**
   * 进入租户详情：先展示列表中的资料，再异步查询完整详情
   *
   * @param row 用户在列表中选中的租户
   */
  function selectTenant(row: TenantResult) {
    if (!canViewTenant.value)
      return
    selectedSnapshot.value = row
    selectedId.value = row.id
  }

  /**
   * 创建接口只返回租户 ID，新租户需再按 ID 查询完整详情
   *
   * @param id 新建租户的 ID
   */
  function selectTenantById(id: string) {
    if (!canViewTenant.value)
      return
    selectedSnapshot.value = null
    selectedId.value = id
  }

  /** 清空当前租户选择，回到租户列表 */
  function clearSelection() {
    selectedId.value = null
    selectedSnapshot.value = null
  }

  // 详情顶部的上一个、下一个只在当前页列表内切换；刷新后列表里没有该租户时不显示
  const neighbors = computed(() => {
    const rows = list.tenants.value

    const index = rows.findIndex(row => row.id === selectedId.value)

    if (index < 0)
      return null

    return {
      current: index + 1,
      total: rows.length,
      prev: rows[index - 1] ?? null,
      next: rows[index + 1] ?? null,
    }
  })

  /** 重新查询当前租户的资料、成员数量和所有者信息 */
  async function refreshAggregate() {
    if (selectedId.value)
      await aggregateQuery.refetch()
  }

  /** 标记当前租户详情已经过期，让 TanStack Query 在需要时重新查询 */
  async function invalidateAggregate() {
    await queryClient.invalidateQueries({ queryKey: aggregateQueryKey.value })
  }

  /** 租户新增和编辑流程 */
  const form = useTenantEdit({
    refreshList: list.refresh,
    refreshRecord: refreshAggregate,
    selectTenant: selectTenantById,
  })

  /**
   * 编辑前重新读取租户详情，提交时带上最新版本号
   *
   * @param row 要编辑的租户
   */
  async function handleEdit(row: TenantResult) {
    await form.handleOpenEditSheet(row)
  }

  /** 新建租户时搜索启用账号，供选择初始管理员 */
  const owner = useTenantOwnerOptions()

  /** 租户可选的文件存储 */
  const storage = useTenantStorageOptions({
    enabled: computed(() => (Boolean(selectedId.value) || form.open.value) && authStore.hasPerm('sys:file:page')),
  })

  /** 租户可选的订阅套餐 */
  const plan = useTenantPlanOptions({
    currentPlanId: () => form.row.value?.planId,
    enabled: form.open,
  })

  /** 当前租户文件存储的名称，未配置时为空表示平台默认存储；存储列表未加载时先显示编码 */
  const storageName = computed(() => {
    const code = tenant.value?.fileStorageCode

    if (!code)
      return null

    return storage.options(code).find(option => option.value === code)?.label ?? code
  })

  /** 租户启停状态操作 */
  const status = useTenantStatus({
    refreshList: list.refresh,
    refreshRecord: refreshAggregate,
  })

  // 所有者代入使用独立弹窗实例；成员页签弹窗仅在成员页签挂载，概览页可直接使用
  const ownerImpersonate = useTenantUserImpersonate()

  /**
   * 以租户管理员为目标打开代入弹窗
   *
   * @param tenantId 要进入的租户
   * @param admin 租户管理员
   */
  function openOwnerImpersonate(tenantId: string, admin: TenantAggregateAdminResult) {
    const realName = admin.realName.trim()

    ownerImpersonate.openForTarget({
      tenantId,
      userId: admin.userId,
      account: admin.account,
      name: realName.length > 0
        ? realName
        : admin.account,
    })
  }

  /** 从概览的所有者卡片发起代入：以当前租户管理员为目标打开代入弹窗 */
  function openImpersonateOwner() {
    if (!permissions.impersonate.value)
      return

    const admin = aggregateQuery.data.value?.admin

    const current = tenant.value

    if (admin && current)
      openOwnerImpersonate(current.id, admin)
  }

  /**
   * 从列表行发起代入：分页接口不带管理员账号，先读取该租户的聚合详情
   *
   * @param row 列表中的租户
   */
  async function openImpersonateOwnerOf(row: TenantResult) {
    if (!permissions.impersonate.value || !authStore.hasPerm('sys:tenant:detail'))
      return

    const detail = await fetchTenantAggregate(row.id)

    if (!detail.admin) {
      toast.warning(t('page.system.tenant.adminUnavailable'))
      return
    }
    openOwnerImpersonate(row.id, detail.admin)
  }

  /** 租户删除和删除后清空选择的流程 */
  const remove = useTenantDelete({
    refreshList: list.refresh,
    // 租户删除后退出详情并显示空状态，等待重新选择
    onDeleted: clearSelection,
  })

  /** 资源分配复用聚合详情，保存后同步租户版本和列表 */
  const resources = useTenantResourcesTab({
    tenant: () => aggregateQuery.data.value?.tenant,
    isLoading: () => aggregateQuery.isFetching.value,
    canUpdate: () => permissions.update.value,
    onSaved: async () => {
      await Promise.all([
        list.refresh(),
        refreshAggregate(),
      ])
    },
  })

  return {
    list,
    activeTab,
    selectedId,
    tenant,
    module,
    resources,
    userTab,
    aggregate: aggregateQuery.data,
    aggregateLoading: aggregateQuery.isFetching,
    aggregateFirstLoading: aggregateQuery.isLoading,
    aggregateError: aggregateQuery.error,
    neighbors,
    selectTenant,
    selectTenantById,
    clearSelection,
    form,
    owner,
    storage,
    plan,
    storageName,
    handleEdit,
    status,
    remove,
    ownerImpersonate,
    openImpersonateOwner,
    openImpersonateOwnerOf,
    permissions,
    refreshAggregate,
    invalidateAggregate,
  }
}

export type UseTenantPageReturn = ReturnType<typeof useTenantPage>
