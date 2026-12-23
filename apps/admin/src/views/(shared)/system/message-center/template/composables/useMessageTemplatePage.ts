import type { TABLE_KEY } from '@panova/framework/constants'
import type { MessageTemplateResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { TemplateSearch } from '../shared/template-form'
import { useDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { fetchMessageTemplateList, fetchMessageTemplateRemove } from '@panova/framework/service/api'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  createTemplateSearch,
  filterTemplates,
  savedTemplateId,
  templateQueryScope,
} from '../shared/template-form'
import { createMessageTemplateRowActions } from '../table/actions'
import { createMessageTemplateColumns } from '../table/columns'
import { useMessageTemplateEditor } from './useMessageTemplateEditor'

/** 页面入口配置 */
export interface UseMessageTemplatePageOptions {
  /** 列布局标识 */
  tableKey: TABLE_KEY
}

/**
 * 消息模板页面：列出当前工作区的模板及使用它的场景，编辑、删除、预览和测试发送；租户还能只读查看平台模板，
 * 可在预置模板所属场景中新建模板，并以预置模板的内容作为初始内容；平台与租户工作区共用
 *
 * @param options 两端入口传入的表格标识
 * @returns 页面状态与操作
 */
export function useMessageTemplatePage(options: UseMessageTemplatePageOptions) {
  const { t } = useI18n()

  /** 保存或删除后刷新列表 */
  const queryClient = useQueryClient()

  /** 查询缓存键前缀，切换登录身份后失效 */
  const scope = computed(() => templateQueryScope())

  /** 模板列表 */
  const query = useQuery({
    queryKey: computed(() => [...scope.value, 'list']),
    queryFn: ({ signal }) => fetchMessageTemplateList({ signal }),
    staleTime: 0,
  })

  /** 列表数据 */
  const templates = computed(() => query.data.value ?? [])

  /** 搜索区正在编辑、尚未应用的条件 */
  const searchParams = ref<TemplateSearch>(createTemplateSearch())

  /** 已应用的搜索条件 */
  const appliedSearch = ref<TemplateSearch>(createTemplateSearch())

  /** 按已应用条件筛选后的模板；接口不分页，筛选在页面内完成 */
  const filteredTemplates = computed(() => filterTemplates(templates.value, appliedSearch.value))

  /** 关联场景的筛选项，取列表中出现过的场景 */
  const sceneOptions = computed<SelectOption<string>[]>(() => {
    const scenes = new Map(templates.value.flatMap(row => row.scenes).map(scene => [scene.sceneCode, scene.sceneName]))

    return [...scenes].map(([value, label]) => ({
      value,
      label,
      hint: value,
      searchText: `${label} ${value}`,
    }))
  })

  /** 应用搜索区的条件 */
  function search() {
    appliedSearch.value = { ...searchParams.value }
  }

  /**
   * 修改部分条件并立即应用，工具栏下拉筛选使用
   * @param patch 要修改的条件
   */
  function updateSearchParams(patch: Partial<TemplateSearch>) {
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

  /** 编辑抽屉，含预览和测试发送 */
  const editor = useMessageTemplateEditor()

  /** 删除确认；预置模板和被场景关联的模板不能删除，按钮已禁用，后端也会拒绝 */
  const remove = useConfirmAction<MessageTemplateResult>({
    api: row => fetchMessageTemplateRemove(savedTemplateId(row) ?? '', row.version),
    message: row => t('common.deleteConfirm', {
      target: t('page.system.messageTemplate.entity'),
      name: row?.name ?? '',
    }),
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: refresh,
  })

  /** 本地数据表格 */
  const table = useDataTable<MessageTemplateResult>({
    tableKey: options.tableKey,
    data: filteredTemplates,
    columns: computed(() => createMessageTemplateColumns(t)),
    rowId: row => savedTemplateId(row) ?? '',
    showIndex: false,
    enableRowSelection: false,
    enableColumnFilters: false,
    enableSorting: false,
  })

  return {
    loading: computed(() => query.isFetching.value),
    table,
    editor,
    remove,
    rowActions: computed(() => createMessageTemplateRowActions(t, {
      onEdit: row => editor.form.handleOpenEditSheet(row),
      onCreateFrom: row => editor.handleOpenCreateSheet(row.scenes[0]?.sceneCode ?? '', row.code),
      onDelete: remove.handleOpenDialog,
    })),
    refresh,
    searchParams,
    search,
    updateSearchParams,
    sceneOptions,
  }
}

export type UseMessageTemplatePageReturn = ReturnType<typeof useMessageTemplatePage>
