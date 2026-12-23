import type { TABLE_KEY } from '@panova/framework/constants'
import type { MessageSceneResult } from '@panova/framework/service/api'
import type { SceneForm, SceneSearch } from '../shared/scene-form'
import { useDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction, useFormAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchMessageScene,
  fetchMessageSceneList,
  fetchMessageSceneOptions,
  fetchMessageSceneRestore,
  fetchMessageSceneUpdate,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMessageTemplateEditor } from '../../template'
import { createSceneSearch, filterScenes, toUpdateParams } from '../shared/scene-form'
import { createMessageSceneRowActions } from '../table/actions'
import { createMessageSceneColumns } from '../table/columns'
import { useMessageScenePreview } from './useMessageScenePreview'

/** 新建的模板关联到场景后，把它合并到编辑中的场景表单 */
export type SceneTemplateCreated = (code: string, latest: MessageSceneResult) => void

/** 页面入口配置 */
export interface UseMessageScenePageOptions {
  /** 列布局标识 */
  tableKey: TABLE_KEY
  /** 场景能否沿用平台模板；租户工作区可以，平台本身就是模板来源 */
  canInheritTemplates: boolean
}

/**
 * 消息场景页面：场景列表、编辑抽屉、恢复默认、关联与新建模板和接收人预览，平台与租户工作区共用
 *
 * @param options 两端入口传入的表格标识和模板沿用能力
 * @returns 页面状态与操作
 */
export function useMessageScenePage(options: UseMessageScenePageOptions) {
  const { t } = useI18n()

  /** 保存或恢复后刷新列表 */
  const queryClient = useQueryClient()

  /** 查询缓存键前缀，切换登录身份后失效 */
  const scope = computed(() => ['message-scene'])

  /** 场景列表 */
  const query = useQuery({
    queryKey: computed(() => [...scope.value, 'list']),
    queryFn: ({ signal }) => fetchMessageSceneList({ signal }),
    staleTime: 0,
  })

  /** 列表数据 */
  const scenes = computed(() => query.data.value ?? [])

  /** 状态筛选项 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 消息分类字典 */
  const categoryDict = useDict(DICT_TYPE.MESSAGE_CATEGORY)

  /** 消息渠道字典 */
  const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

  /** 搜索区正在编辑、尚未应用的条件 */
  const searchParams = ref<SceneSearch>(createSceneSearch())

  /** 已应用的搜索条件 */
  const appliedSearch = ref<SceneSearch>(createSceneSearch())

  /** 按已应用条件筛选后的场景；接口不分页，筛选在页面内完成 */
  const filteredScenes = computed(() => filterScenes(scenes.value, appliedSearch.value))

  /** 应用搜索区的条件 */
  function search() {
    appliedSearch.value = { ...searchParams.value }
  }

  /**
   * 修改部分条件并立即应用，工具栏下拉筛选使用
   * @param patch 要修改的条件
   */
  function updateSearchParams(patch: Partial<SceneSearch>) {
    searchParams.value = {
      ...searchParams.value,
      ...patch,
    }
    search()
  }

  /** 刷新列表和详情 */
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: scope.value })
  }

  /**
   * 场景详情的缓存键
   *
   * @param sceneCode 场景编码
   * @returns 缓存键
   */
  function detailKey(sceneCode: string) {
    return [...scope.value, 'detail', sceneCode]
  }

  /** 在场景中新建模板后读取的最新场景配置；新建会更新场景记录，保存时优先使用它的 ID 和版本号 */
  let linkedScene: Nullable<MessageSceneResult> = null

  // 场景由代码注册，页面只编辑不新增；保存时带上读取详情时的版本号做并发检查
  const form = useFormAction<MessageSceneResult, SceneForm>({
    create: () => Promise.reject(new Error(t('page.system.messageScene.createUnsupported'))),
    update: (row, value) => {
      const scene = linkedScene ?? queryClient.getQueryData<MessageSceneResult>(detailKey(row.sceneCode))

      return fetchMessageSceneUpdate(toUpdateParams(row.sceneCode, value, scene))
    },
    onSuccess: refresh,
  })

  // 每次打开抽屉都从读取的详情取版本号
  watch(() => form.open.value, (opened) => {
    if (opened) {
      linkedScene = null
    }
  })

  /** 编辑中的场景编码；关闭抽屉后保留，避免关闭动画期间内容切回加载状态 */
  const editingCode = computed(() => form.row.value?.sceneCode)

  /** 编辑中的场景详情 */
  const detailQuery = useQuery({
    queryKey: computed(() => detailKey(editingCode.value ?? '')),
    queryFn: ({ signal }) => fetchMessageScene(editingCode.value ?? '', { signal }),
    enabled: computed(() => form.open.value && editingCode.value != null),
    staleTime: 0,
  })

  /** 编辑中的场景，带出失效引用；详情未返回前为空 */
  const detail = computed<Nullable<MessageSceneResult>>(() => editingCode.value != null && detailQuery.data.value?.sceneCode === editingCode.value
    ? detailQuery.data.value
    : null)

  /** 平台配置的渠道账号和规则可选的角色、组织、部门、岗位、用户，编辑抽屉打开后一次读取 */
  const optionsQuery = useQuery({
    queryKey: computed(() => [...scope.value, 'options']),
    queryFn: ({ signal }) => fetchMessageSceneOptions({ signal }),
    enabled: computed(() => form.open.value),
  })

  /** 接收人预览 */
  const preview = useMessageScenePreview()

  /** 新建模板成功后合并到编辑中的场景表单，由场景抽屉打开新建时传入，同时记下当时场景抽屉的那次打开 */
  let templateCreated: Nullable<{ merge: SceneTemplateCreated, isCurrent: () => boolean }> = null

  /**
   * 模板已新建并关联到场景：读取最新配置取得新版本号，再合并到表单；
   * 不刷新详情缓存，刷新会用已保存的配置重置抽屉，尚未保存的修改随之丢失
   *
   * @param _id 新模板的 ID
   * @param code 新模板的编码，场景按编码关联
   */
  async function handleTemplateCreated(_id: string, code: string) {
    // 发起新建时的场景抽屉快照，避免异步期间被后续新建覆盖
    const pending = templateCreated

    const sceneCode = editingCode.value

    try {
      // 1. 确认仍是发起新建的场景抽屉，读取模板关联后的最新配置
      if (sceneCode != null && pending?.isCurrent()) {
        const latest = await fetchMessageScene(sceneCode)

        // 2. 响应返回后再次确认抽屉未变，合并关联配置并更新版本号
        if (pending.isCurrent()) {
          linkedScene = latest
          pending.merge(code, latest)
        }
      }

      // 3. 只刷新候选项和列表，避免详情重载覆盖抽屉中尚未保存的内容
      await Promise.all([
        optionsQuery.refetch(),
        queryClient.invalidateQueries({
          queryKey: [...scope.value, 'list'],
          exact: true,
        }),
      ])
    }
    catch (error) {
      // 模板已经新建，这里只提示读取失败；保存场景时版本号不一致会再提示刷新
      toastRequestError(error)
    }
  }

  /** 在场景中新建模板的抽屉 */
  const templateEditor = useMessageTemplateEditor({ onCreated: handleTemplateCreated })

  /**
   * 在编辑中的场景里新建模板
   *
   * @param onCreated 新建后合并到场景表单
   */
  function createTemplate(onCreated: SceneTemplateCreated) {
    const sceneCode = editingCode.value

    if (sceneCode != null) {
      templateCreated = {
        merge: onCreated,
        isCurrent: form.captureOpen(),
      }
      templateEditor.handleOpenCreateSheet(sceneCode)
    }
  }

  /** 恢复默认确认，删除当前工作区的配置 */
  const restore = useConfirmAction<MessageSceneResult>({
    api: row => fetchMessageSceneRestore({
      id: row.id,
      version: row.version,
    }),
    message: row => t('page.system.messageScene.restoreConfirm', { name: row?.name ?? '' }),
    successMessage: () => t('page.system.messageScene.restoreSuccess'),
    onSuccess: refresh,
  })

  /** 本地数据表格 */
  const table = useDataTable<MessageSceneResult>({
    tableKey: options.tableKey,
    data: filteredScenes,
    columns: computed(() => createMessageSceneColumns(t, { category: categoryDict, channel: channelDict })),
    rowId: row => row.sceneCode,
    showIndex: false,
    enableRowSelection: false,
    enableColumnFilters: false,
    enableSorting: false,
  })

  return {
    loading: computed(() => query.isFetching.value),
    table,
    form,
    detail,
    detailLoading: computed(() => detailQuery.isFetching.value),
    channelOptions: computed(() => optionsQuery.data.value?.channels ?? []),
    templateOptions: computed(() => optionsQuery.data.value?.templates ?? []),
    templateEditor,
    createTemplate,
    canInheritTemplates: options.canInheritTemplates,
    receiverOptions: computed(() => optionsQuery.data.value?.receivers),
    receiverLoading: computed(() => optionsQuery.isFetching.value),
    preview,
    restore,
    rowActions: createMessageSceneRowActions(t, {
      onEdit: row => form.handleOpenEditSheet(row),
      onRestore: restore.handleOpenDialog,
    }),
    refresh,
    searchParams,
    search,
    updateSearchParams,
    categoryOptions: categoryDict.options,
    statusOptions: statusDict.options,
  }
}

export type UseMessageScenePageReturn = ReturnType<typeof useMessageScenePage>
