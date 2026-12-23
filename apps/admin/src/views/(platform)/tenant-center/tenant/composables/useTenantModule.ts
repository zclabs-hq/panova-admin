import type { ConfirmDialogContext } from '@panova/framework/components/form'
import type { TenantMenuActivateParams } from '@panova/framework/service/api'
import type { TenantModuleDistribution, TenantModuleNode } from '../shared/tenant-module'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { FETCH_ALL_PAGE_SIZE } from '@panova/framework/constants'
import { fetchTenantMenuActivate, fetchTenantMenuAssignableTree, fetchTenantMenuList } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { flattenTree } from '@panova/utils/tree'
import { useMutation, useQuery } from '@tanstack/vue-query'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import {
  buildActivatePayload,
  buildAssignableTree,
  buildTenantModuleIndex,
  flattenAssignableNodes,
  normalizeSelection,
} from '../shared/tenant-module'
import { useTenantMenuSelection } from './useTenantMenuSelection'
import { useTenantPlanMenuReset } from './useTenantPlanMenuReset'

export type {
  TenantModuleChange,
  TenantModuleDistribution,
  TenantModuleFilter,
  TenantModuleNode,
  TenantModuleNodeState,
} from '../shared/tenant-module'

/**
 * 保存前按最新平台菜单校验，排除已下线或不向租户开放的菜单
 *
 * @param assignablePool 提供最新可分配菜单平铺列表的取值函数
 * @returns 提交参数的 zod 校验规则
 */
function useTenantModuleSchemas(assignablePool: () => TenantModuleNode[]) {
  const { t } = useI18n()

  /** 提交前验证菜单仍属于租户可分配集合 */
  const activatePayloadSchema = z.array(z.string()).min(0).superRefine((value, ctx) => {
    const assignableIds = new Set(assignablePool().map(node => node.id))

    for (const menuId of value) {
      if (!assignableIds.has(menuId)) {
        ctx.addIssue({
          code: 'custom',
          message: t('page.system.tenant.moduleNotAssignable', { menuId }),
        })
      }
    }
  })

  return { activatePayloadSchema }
}

/** 租户模块开通流程的依赖与权限 */
interface UseTenantModuleOptions {
  /** 当前查看的租户 id，未选中时返回空值 */
  tenantId: () => Nullish<string>
  /** 是否具备查看租户菜单权限 */
  canView: () => boolean
  /** 是否具备开通或保存租户菜单权限 */
  canActivate: () => boolean
  /** 菜单变更后刷新租户详情及版本 */
  onSaved: () => Promise<void>
}

/**
 * 管理租户已开通页面，按平台菜单选择范围全量保存，未选页面将停用
 *
 * @param options 当前租户、权限判断与刷新回调
 * @returns 模块开通树的勾选状态、概览统计与保存流程
 */
export function useTenantModule(options: UseTenantModuleOptions) {
  const { tenantId, canView, canActivate, onSaved } = options

  const { t } = useI18n()

  const { menuName } = useMenuLabel()

  /** 全量开通确认框的开关 */
  const { state: confirmOpen, setTrue: showConfirm, setFalse: hideConfirm } = useBoolean()

  /** 当前租户尚未提交的菜单勾选 */
  const currentSelection = ref<Set<string>>(new Set())

  /** 确认框打开时固定的提交参数 */
  const pendingParams = shallowRef<Nullable<TenantMenuActivateParams>>(null)

  /** 是否允许查看当前租户的菜单模块 */
  const queryEnabled = computed(() => Boolean(tenantId()) && canView())

  /** 是否允许修改并保存租户开通菜单 */
  const canEditModule = computed(() => canActivate())

  /** 平台当前允许租户开通的菜单树 */
  const assignableTreeQuery = useQuery({
    queryKey: [
      'platform',
      'tenant',
      'module',
      'assignable-tree',
    ],
    queryFn: fetchTenantMenuAssignableTree,
    enabled: queryEnabled,
  })

  /** 当前租户已开通的菜单查询 */
  const tenantMenuQuery = useQuery({
    queryKey: computed<readonly unknown[]>(() => [
      'platform',
      'tenant',
      'module',
      'activated',
      tenantId(),
    ]),
    queryFn: () => {
      const id = tenantId()

      if (!id)
        throw new Error(t('page.system.tenant.missingTenantId'))

      return fetchTenantMenuList({
        tenantId: id,
        pageNo: 1,
        pageSize: FETCH_ALL_PAGE_SIZE,
      })
    },
    enabled: queryEnabled,
  })

  /** 整理后的可分配菜单树 */
  const assignableTree = computed(() => buildAssignableTree(assignableTreeQuery.data.value ?? []))

  /** 完整菜单含按钮，用于按套餐重置预览显示名称 */
  const allAssignableMenus = computed(() => flattenTree(assignableTreeQuery.data.value ?? [], node => node))

  /** 用于校验和计数的可分配菜单平铺列表 */
  const assignablePool = computed(() => flattenAssignableNodes(assignableTree.value))

  /** 子树 ID 与父子关系索引 */
  const moduleIndex = computed(() => buildTenantModuleIndex(assignableTree.value))

  /** 以最新可分配菜单构建提交校验 */
  const { activatePayloadSchema } = useTenantModuleSchemas(() => assignablePool.value)

  /** 服务端返回的当前租户已开通菜单 */
  const activatedIds = computed(() =>
    new Set((tenantMenuQuery.data.value?.data ?? []).map(item => item.menuId)),
  )

  /** 服务端已开通的菜单，补齐上级目录后用于还原勾选 */
  const activatedBaseline = computed(() => normalizeSelection(activatedIds.value, moduleIndex.value))

  /** 当前草稿中可分配菜单的已选数量 */
  const activatedAssignableCount = computed(() => {
    const selected = currentSelection.value

    return assignablePool.value.filter(node => selected.has(node.id)).length
  })

  /** 任一菜单查询尚未完成时的刷新状态 */
  const loading = computed(() => assignableTreeQuery.isFetching.value || tenantMenuQuery.isFetching.value)

  /** 首次进入页面时的加载状态 */
  const firstLoading = computed(() => assignableTreeQuery.isLoading.value || tenantMenuQuery.isLoading.value)

  /** 确认框展示本次开通数量与可分配总数 */
  const confirmMessage = computed(() => {
    const menuIds = pendingParams.value?.menuIds ?? []

    return t('page.system.tenant.moduleConfirm', {
      current: menuIds.length > 0
        ? menuIds.filter(id => moduleIndex.value.assignableIds.has(id)).length
        : activatedAssignableCount.value,
      total: assignablePool.value.length,
    })
  })

  // 请求失败时全局已显示错误提示，此处不再重复提示，避免管理员看到相同信息两次
  const activateMutation = useMutation({
    mutationFn: fetchTenantMenuActivate,
    onSuccess: async () => {
      toast.success(t('common.saveSuccess'))
      hideConfirm()
      pendingParams.value = null
      await Promise.all([
        tenantMenuQuery.refetch(),
        onSaved(),
      ])
    },
  })

  /** 租户已选中、具备开通权限且查询和提交均空闲时允许保存 */
  const canSubmit = computed(() => Boolean(tenantId()) && canEditModule.value && !loading.value && !activateMutation.isPending.value)

  // 切换租户或重新加载菜单后，以后端结果重置勾选状态，避免跨租户残留未保存选择
  watch(
    activatedBaseline,
    (baseline) => {
      currentSelection.value = new Set(baseline)
    },
    { immediate: true },
  )

  /** 勾选、搜索、筛选和展开与套餐菜单模板共用 */
  const selection = useTenantMenuSelection({
    tree: () => assignableTree.value,
    selection: () => currentSelection.value,
    setSelection: (next) => { currentSelection.value = next },
    baseline: () => activatedBaseline.value,
    loading: () => loading.value,
    firstLoading: () => firstLoading.value,
  })

  const { isChecked, selectedDescendantCount, descendantCount } = selection

  /** 概览卡片展示的一级目录开通数量 */
  const moduleDistribution = computed<TenantModuleDistribution[]>(() =>
    assignableTree.value.map(node => ({
      id: node.id,
      name: menuName(node),
      icon: node.icon,
      selected: selectedDescendantCount(node) + (isChecked(node.id)
        ? 1
        : 0),
      total: descendantCount(node) + 1,
      // 概览只列一级菜单下面已开通的直属页面，完整层级留到“模块开通”里看
      modules: node.children
        .filter(child => isChecked(child.id))
        .map(child => menuName(child)),
    })),
  )

  // 只统计菜单页面的变化；目录跟着下级自动勾上或取消，算进来会让数量虚高
  const changes = computed(() => {
    const baseline = activatedBaseline.value

    const current = currentSelection.value

    const pages = assignablePool.value.filter(node => node.children.length === 0)

    return {
      added: pages.filter(node => current.has(node.id) && !baseline.has(node.id)),
      removed: pages.filter(node => !current.has(node.id) && baseline.has(node.id)),
    }
  })

  /** 未保存的菜单页面变化数量 */
  const changeCount = computed(() => changes.value.added.length + changes.value.removed.length)

  /** 撤销未保存的勾选，回到服务端已开通的状态 */
  function resetSelection() {
    currentSelection.value = new Set(activatedBaseline.value)
  }

  /** 当前勾选是否有未保存的改动 */
  const isDirty = computed(() => {
    const baseline = activatedBaseline.value

    const current = currentSelection.value

    if (baseline.size !== current.size) {
      return true
    }
    for (const id of current) {
      if (!baseline.has(id)) {
        return true
      }
    }
    return false
  })

  /** 保存前固定租户 ID 和菜单清单，避免确认框打开后切换租户 */
  function openSubmit() {
    if (!canEditModule.value) {
      return
    }

    // 1. 确认保存目标，未选租户时停止提交
    const id = tenantId()

    if (!id) {
      toast.warning(t('page.system.tenant.noTenantSelected'))
      return
    }

    try {
      // 2. 按最新可分配目录整理并校验菜单清单
      const payload = buildActivatePayload(currentSelection.value, assignablePool.value)

      activatePayloadSchema.parse(payload)

      // 3. 固定租户和菜单清单，后端按已选页面自动展开和收回下属按钮，前端只提交目录与页面
      pendingParams.value = {
        tenantId: id,
        menuIds: payload,
        version: tenantMenuQuery.data.value?.tenantVersion ?? null,
      }
      showConfirm()
    }
    catch {
      toast.error(t('page.system.tenant.modulePreflightFailed'))
    }
  }

  /** 确认后提交本次固定的全量菜单清单；失败时保留确认框，方便管理员重试 */
  async function confirmSubmit() {
    const params = pendingParams.value

    if (!params) {
      return
    }

    try {
      await activateMutation.mutateAsync(params)
    }
    catch {
      // 错误由全局统一提示；确认框先留着，管理员可以不重新勾选，直接再试一次
    }
  }

  /** 同时刷新菜单和租户详情，避免后续操作提交旧版本 */
  async function refresh() {
    if (!canView()) {
      return
    }

    const tasks: Array<Promise<unknown>> = [
      assignableTreeQuery.refetch(),
    ]

    if (tenantId()) {
      tasks.push(tenantMenuQuery.refetch(), onSaved())
    }
    await Promise.all(tasks)
  }

  /** 按套餐重置菜单的预览与提交流程 */
  const planReset = useTenantPlanMenuReset({
    tenantId,
    onSuccess: refresh,
  })

  /** 确认弹层需要的消息与提交状态 */
  const confirm: ConfirmDialogContext = {
    open: confirmOpen,
    message: confirmMessage,
    submitting: activateMutation.isPending,
    confirm: confirmSubmit,
    close: hideConfirm,
  }

  return {
    ...selection,
    allAssignableMenus,
    moduleDistribution,
    canActivate: canEditModule,
    canSubmit,
    isDirty,
    changes,
    changeCount,
    resetSelection,
    confirm,
    activatedAssignableCount,
    assignableCount: computed(() => assignablePool.value.length),
    openSubmit,
    refresh,
    planReset,
  }
}

export type UseTenantModuleReturn = ReturnType<typeof useTenantModule>
