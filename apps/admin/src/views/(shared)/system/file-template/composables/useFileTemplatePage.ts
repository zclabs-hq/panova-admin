import type { CommonStatus, FileTemplateType } from '@panova/framework/enums'
import type {
  DatasetTemplateInspectResult,
  ExportTimeFieldResult,
  FileTemplateCreateParams,
  FileTemplateResult,
  FileTemplateUpdateParams,
  SystemFileResult,
} from '@panova/framework/service/api'
import type { FileBlobResult } from '@panova/framework/service/types'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type {
  FileTemplateGroup,
  FileTemplateRecordRow,
  FileTemplateTableEntry,
  TemplateTypeFilter,
} from '../shared'
import { useDataTable } from '@panova/framework/components/data-table'
import { invalidateExportTemplates } from '@panova/framework/components/file-template'
import { useConfirmAction, useFormAction, useStatusAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, FILE_TEMPLATE_ORIGIN, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { withVersion } from '@panova/framework/lib/version'
import { formatLocaleLabel } from '@panova/framework/locales'
import {
  fetchFileTemplateAvailableContent,
  fetchFileTemplateContent,
  fetchFileTemplateCreate,
  fetchFileTemplateDatasetInspect,
  fetchFileTemplateDelete,
  fetchFileTemplateExportBusinesses,
  fetchFileTemplateExportFields,
  fetchFileTemplateGroupOverride,
  fetchFileTemplateGroupRestore,
  fetchFileTemplateImportPurposes,
  fetchFileTemplates,
  fetchFileTemplateUpdate,
  fetchFileTemplateUpload,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { joinDisplayParts } from '@panova/utils/display'
import { saveFileBlob } from '@panova/utils/file'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  buildBusinessEntries,
  buildFileTemplateGroupParams,
  buildStatusToggleUpdateParams,
  countTemplateTypes,
  filterFileTemplateGroups,
  groupFileTemplates,
  isInheritedImportSample,
  isTemplateBusiness,
  parseTemplateBusiness,
  templateBusinessCode,
} from '../shared'
import { createFileTemplateGroupRowActions, createFileTemplateRecordRowActions } from '../table/actions'
import { createFileTemplateColumns, recordFormatLabel } from '../table/columns'
import { useFileTemplatePreview } from './useFileTemplatePreview'

/** 用 kind 区分新建和编辑模板的提交参数 */
export type FileTemplateSubmitPayload =
  | { kind: 'create', params: FileTemplateCreateParams }
  | { kind: 'edit', params: FileTemplateUpdateParams }

/** 上传并识别数据模板的结果 */
export interface DatasetUploadInspectOutput {
  /** 已上传的文件记录 */
  file: SystemFileResult
  /** 从文件中识别出的表头和因公式锁定的列 */
  inspect: DatasetTemplateInspectResult
}

/**
 * 以模板记录 ID 标识下载操作，供行内按钮显示下载状态
 *
 * @param row 带所在组的记录
 * @returns 操作对象键
 */
function downloadKey(row: FileTemplateRecordRow) {
  return `download:${row.id}`
}

/**
 * 继承的导入样例通过业务可用模板接口下载，其他文件从当前工作区读取
 *
 * @param group 记录所在的组
 * @param row 模板记录
 * @returns 文件内容和后端给的文件名
 */
async function readRecordFile(group: FileTemplateGroup, row: FileTemplateResult): Promise<FileBlobResult> {
  if (isInheritedImportSample(group, row)) {
    return fetchFileTemplateAvailableContent(row.id, {
      businessModule: row.businessModule,
      businessType: row.businessType,
    })
  }
  return { blob: await fetchFileTemplateContent(row.id) }
}

/** 业务模块编码对应的名称翻译键 */
const MODULE_LABEL_KEYS: Readonly<Record<string, string>> = Object.freeze({
  sales: 'page.system.fileTemplate.module.sales',
  purchase: 'page.system.fileTemplate.module.purchase',
  system: 'page.system.fileTemplate.module.system',
  workflow: 'page.system.fileTemplate.module.workflow',
})

/** 页面入口配置 */
export interface UseFileTemplatePageOptions {
  /** 表格列布局的稳定标识，平台和租户各一个 */
  tableKey: string
  /** 维护的是否租户模板；租户可以把平台的整组模板另存一份覆盖 */
  tenantTemplate: boolean
}

/**
 * 管理模板的业务筛选、分组、编辑和预览，以及租户对平台模板的覆盖和恢复
 *
 * @param options 页面作用域配置
 * @returns 页面状态与操作
 */
export function useFileTemplatePage(options: UseFileTemplatePageOptions) {
  const { t, locale } = useI18n()

  /** 保存或删除后刷新列表 */
  const queryClient = useQueryClient()

  /** 业务来源的显示名称 */
  const businessDict = useDict(DICT_TYPE.FILE_BUSINESS_SOURCE)

  /** 本工作区维护的记录归属 */
  const ownOrigin = options.tenantTemplate ? FILE_TEMPLATE_ORIGIN.TENANT : FILE_TEMPLATE_ORIGIN.PLATFORM

  /** 列表按业务筛选，空字符串表示全部业务 */
  const businessFilter = ref('')

  /** 列表按模板类型筛选，空字符串表示全部 */
  const typeFilter = ref<TemplateTypeFilter>('')

  /** 按名称或编码搜索 */
  const keyword = ref('')

  /** 模板文件上传中 */
  const { state: uploading, setTrue: startUpload, setFalse: stopUpload } = useBoolean()

  /** 正在下载或操作的行键，防止重复点击 */
  const busyKey = ref('')

  /** 查询缓存键前缀，平台模板和租户模板各一套 */
  const scope = computed(() => ['file-template', options.tenantTemplate])

  /** 当前工作区的模板，含继承的和已停用的；数量少，一次取全部后在本地筛选 */
  const query = useQuery({
    queryKey: computed(() => [...scope.value, 'list']),
    queryFn: ({ signal }) => fetchFileTemplates({}, signal),
    staleTime: 0,
  })

  /** 已注册导出器的业务，以及各业务支持的模板类型和时间字段 */
  const exportBusinessQuery = useQuery({
    queryKey: computed(() => [...scope.value, 'export-business']),
    queryFn: ({ signal }) => fetchFileTemplateExportBusinesses(signal),
    staleTime: Infinity,
  })

  /** 按业务、模板类型和编码分组，租户自有模板整组优先 */
  const allGroups = computed(() => groupFileTemplates(query.data.value ?? [], ownOrigin))

  /** 当前业务下的模板组，用于统计各类型的数量 */
  const businessScopedGroups = computed(() => allGroups.value.filter(group =>
    !businessFilter.value || group.businessCode === businessFilter.value))

  /** 各类型页签显示的模板组数，随所选业务更新 */
  const typeCounts = computed(() => countTemplateTypes(businessScopedGroups.value))

  /** 按类型和关键词过滤后的模板组 */
  const filteredGroups = computed(() => {
    const typed = businessScopedGroups.value.filter(group =>
      !typeFilter.value || group.templateType === typeFilter.value)

    return filterFileTemplateGroups(typed, keyword.value)
  })

  /** 查看全部业务时按业务分组，选中单个业务后直接列出模板组 */
  const tableRows = computed<FileTemplateTableEntry[]>(() => {
    if (!businessFilter.value) {
      return buildBusinessEntries(filteredGroups.value)
    }
    return filteredGroups.value.map(group => ({
      kind: 'group',
      id: group.key,
      group,
    }))
  })

  /** “全部业务”对应的模板组总数 */
  const totalGroupCount = computed(() => allGroups.value.length)

  /**
   * 业务模块的显示名称
   *
   * @param businessModule 模块编码
   * @returns 本地化模块名称
   */
  function moduleLabel(businessModule: string): string {
    const key = MODULE_LABEL_KEYS[businessModule]

    return key
      ? t(key)
      : businessModule
  }

  /**
   * 模板语言显示名称
   *
   * @param code 语言编码
   * @returns 中文或 English
   */
  function localeLabel(code: string): string {
    return formatLocaleLabel(code, t)
  }

  /** 导出业务字典按编码索引 */
  const exportBusinessMap = computed(() => new Map(
    (exportBusinessQuery.data.value ?? []).map(entry => [
      templateBusinessCode(entry),
      entry,
    ]),
  ))

  /**
   * 业务名称优先取导出器提供的名称，其次查字典，找不到时显示业务编码
   *
   * @param template 包含模块和类型的对象
   * @returns 本地化业务名称
   */
  function businessLabel(template: Pick<FileTemplateResult, 'businessModule' | 'businessType'>): string {
    const code = templateBusinessCode(template)

    const registered = exportBusinessMap.value.get(code)?.label

    return registered || businessDict.label(code, code)
  }

  /** 导入模板可选的单据业务，排除 file_business_source 中仅供内部存储使用的项 */
  const importBusinessOptions = computed<SelectOption<string>[]>(() => businessDict.options.value
    .map(option => String(option.value))
    .filter(isTemplateBusiness)
    .map(code => ({
      label: businessDict.label(code, code),
      value: code,
      hint: code,
      searchText: `${businessDict.label(code, code)} ${code}`,
    })))

  /** 单据模板可选业务 */
  const documentBusinessOptions = computed<SelectOption<string>[]>(() => (exportBusinessQuery.data.value ?? [])
    .filter(entry => entry.supportsDocument)
    .map((entry) => {
      const code = templateBusinessCode(entry)

      const label = entry.label || businessDict.label(code, code)

      return {
        label,
        value: code,
        hint: code,
        searchText: `${label} ${code}`,
      }
    }))

  /** 数据模板可选业务 */
  const datasetBusinessOptions = computed<SelectOption<string>[]>(() => (exportBusinessQuery.data.value ?? [])
    .filter(entry => entry.supportsDataset)
    .map((entry) => {
      const code = templateBusinessCode(entry)

      const label = entry.label || businessDict.label(code, code)

      return {
        label,
        value: code,
        hint: code,
        searchText: `${label} ${code}`,
      }
    }))

  /** 合并可导入、可导出和已有模板的业务，保留模板组数为零的选项 */
  const businessOptions = computed<SelectOption<string>[]>(() => {
    const countsByCode = new Map<string, number>()

    for (const code of exportBusinessMap.value.keys()) {
      countsByCode.set(code, 0)
    }
    for (const option of importBusinessOptions.value) {
      countsByCode.set(option.value, 0)
    }
    for (const group of allGroups.value) {
      countsByCode.set(group.businessCode, (countsByCode.get(group.businessCode) ?? 0) + 1)
    }

    const items: SelectOption<string>[] = []

    for (const [code, count] of countsByCode) {
      const { businessModule, businessType } = parseTemplateBusiness(code)

      if (!businessModule || !businessType) {
        continue
      }

      const label = businessLabel({ businessModule, businessType })

      items.push({
        value: code,
        label,
        groupLabel: moduleLabel(businessModule),
        hint: String(count),
        searchText: `${label} ${code}`,
      })
    }
    return items
  })

  /**
   * 模板组的来源；租户另存了平台模板时标为租户覆盖
   *
   * @param group 模板组
   * @returns 来源显示文本
   */
  function originLabel(group: FileTemplateGroup): string {
    if (group.overriding) {
      return t('page.system.fileTemplate.origin.tenantOverride')
    }
    return t(`file.template.origin.${group.origin}`)
  }

  /** 刷新列表及业务侧缓存 */
  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: [...scope.value, 'list'],
      }),
      invalidateExportTemplates(),
    ])
  }

  /** 正在编辑或添加语言、格式的模板组，新建组时为空 */
  const activeGroup = shallowRef<Nullable<FileTemplateGroup>>(null)

  /** 新建模板时选定的类型，与列表页签筛选分开 */
  const createType = ref<FileTemplateType>(FILE_TEMPLATE_TYPE.IMPORT)

  /** 新建或编辑模板记录的表单状态 */
  const form = useFormAction<FileTemplateResult, FileTemplateSubmitPayload>({
    create: async payload => payload.kind === 'create'
      ? fetchFileTemplateCreate(payload.params)
      : '',
    update: async (row, payload) => {
      if (payload.kind === 'edit') {
        await fetchFileTemplateUpdate(row.id, payload.params)
      }
    },
    onSuccess: refresh,
  })

  /** 当前抽屉使用的模板类型 */
  const activeTemplateType = computed<FileTemplateType>(() => {
    if (form.mode.value === 'edit' && form.row.value) {
      return form.row.value.templateType
    }
    if (activeGroup.value) {
      return activeGroup.value.templateType
    }
    return createType.value
  })

  /** 抽屉当前选中的业务，用于联动查询导出字段或导入用途 */
  const sheetBusiness = ref('')

  /** 抽屉当前是否为导入模板 */
  const sheetTemplateType = ref<FileTemplateType>(FILE_TEMPLATE_TYPE.IMPORT)

  /** 单据/数据模板抽屉可用的导出字段及示例 */
  const fieldsQuery = useQuery({
    queryKey: computed(() => [
      ...scope.value,
      'export-fields',
      sheetBusiness.value,
      sheetTemplateType.value,
    ]),
    queryFn: ({ signal }) => {
      const { businessModule = '', businessType = '' } = parseTemplateBusiness(sheetBusiness.value)

      return fetchFileTemplateExportFields({
        businessModule,
        businessType,
        templateType: sheetTemplateType.value,
      }, signal)
    },
    enabled: computed(() => form.open.value
      && sheetTemplateType.value !== FILE_TEMPLATE_TYPE.IMPORT
      && exportBusinessMap.value.has(sheetBusiness.value)),
    staleTime: Infinity,
  })

  /** 导入模板抽屉可用的导入用途列表 */
  const purposesQuery = useQuery({
    queryKey: computed(() => [...scope.value, 'import-purposes', sheetBusiness.value]),
    queryFn: ({ signal }) => {
      const { businessModule = '', businessType = '' } = parseTemplateBusiness(sheetBusiness.value)

      return fetchFileTemplateImportPurposes({ businessModule, businessType }, signal)
    },
    enabled: computed(() => form.open.value
      && sheetTemplateType.value === FILE_TEMPLATE_TYPE.IMPORT
      && isTemplateBusiness(sheetBusiness.value)),
    staleTime: Infinity,
  })

  /**
   * 按抽屉选中的业务和模板类型加载导出字段或导入用途
   *
   * @param business 业务编码
   * @param templateType 模板类型
   */
  function syncSheetContext(business: string, templateType: FileTemplateType) {
    sheetBusiness.value = business
    sheetTemplateType.value = templateType
  }

  /**
   * 获取数据模板对应业务的可选时间字段清单
   *
   * @param business 业务编码
   * @returns 时间字段选项
   */
  function datasetTimeFields(business: string): ExportTimeFieldResult[] {
    const fromBusiness = exportBusinessMap.value.get(business)?.timeFields

    if (fromBusiness && fromBusiness.length > 0) {
      return fromBusiness
    }
    return fieldsQuery.data.value?.timeFields ?? []
  }

  /** 编辑中的模板示例预览 */
  const preview = useFileTemplatePreview()

  /**
   * 按所选类型新建模板组
   *
   * @param type 模板类型
   */
  function handleOpenCreateSheet(type: FileTemplateType) {
    createType.value = type
    activeGroup.value = null
    form.handleOpenCreateSheet()
  }

  /**
   * 在已有单据或数据模板组内添加语言或格式
   *
   * @param group 目标模板组
   */
  function handleOpenAddVariantSheet(group: FileTemplateGroup) {
    activeGroup.value = group
    form.handleOpenCreateSheet(group.records[0] ?? null)
  }

  /**
   * 编辑单条模板记录
   *
   * @param group 记录所属组
   * @param row 模板记录
   */
  function handleOpenEditSheet(group: FileTemplateGroup, row: FileTemplateResult) {
    activeGroup.value = group
    form.handleOpenEditSheet(row)
  }

  /**
   * 同一时间只运行一个列表操作；需要成功提示的操作完成后刷新列表
   *
   * @param key 操作对象
   * @param action 异步操作
   * @param success 成功提示，为空时不提示
   */
  async function runAction(key: string, action: () => Promise<unknown>, success?: string) {
    if (busyKey.value) {
      return
    }
    busyKey.value = key
    try {
      await action()
      if (success) {
        toast.success(success)
        await refresh()
      }
    }
    catch (error) {
      toastRequestError(error)
    }
    finally {
      busyKey.value = ''
    }
  }

  /**
   * 上传模板文件，保存模板时才绑定；失败时提示并返回空
   *
   * @param file 选择的文件
   * @returns 上传后的系统文件记录
   */
  async function uploadFile(file: File): Promise<Nullable<SystemFileResult>> {
    startUpload()
    try {
      return await fetchFileTemplateUpload(file)
    }
    catch (error) {
      toastRequestError(error)
      return null
    }
    finally {
      stopUpload()
    }
  }

  /**
   * 数据模板通过校验且至少识别出一列后才上传文件
   *
   * @param file 选择的 Excel 或 CSV 文件
   * @param business 当前业务编码
   * @returns 上传记录与识别结果，识别失败时返回空
   */
  async function uploadAndInspectDataset(file: File, business: string): Promise<Nullable<DatasetUploadInspectOutput>> {
    const { businessModule = '', businessType = '' } = parseTemplateBusiness(business)

    if (!businessModule || !businessType) {
      return null
    }
    startUpload()
    try {
      const inspect = await fetchFileTemplateDatasetInspect(file, { businessModule, businessType })

      if (!inspect.valid || inspect.columns.length === 0) {
        toast.error(t('page.system.fileTemplate.dataset.inspectInvalid'))
        return null
      }

      const uploaded = await fetchFileTemplateUpload(file)

      return {
        file: uploaded,
        inspect,
      }
    }
    catch (error) {
      toastRequestError(error)
      return null
    }
    finally {
      stopUpload()
    }
  }

  /**
   * 下载记录的模板文件
   *
   * @param group 记录所在的组
   * @param row 模板记录
   */
  function download(group: FileTemplateGroup, row: FileTemplateResult) {
    const name = row.fileName ?? `${row.code}.${(row.fileFormat ?? 'xlsx').toLowerCase()}`

    void runAction(`download:${row.id}`, async () => {
      const { blob, fileName } = await readRecordFile(group, row)

      saveFileBlob(blob, fileName ?? name)
    })
  }

  /**
   * 确认提示中显示的模板名称，包含语言和格式
   *
   * @param row 模板记录
   * @returns 确认提示中的模板名称
   */
  function recordName(row: FileTemplateResult): string {
    const parts = [row.displayName]

    if (row.templateType !== FILE_TEMPLATE_TYPE.IMPORT) {
      parts.push(localeLabel(row.locale))
    }
    parts.push(recordFormatLabel(t, row))
    return joinDisplayParts(parts)
  }

  /** 删除一条记录及其文件 */
  const remove = useConfirmAction<FileTemplateRecordRow>({
    api: row => fetchFileTemplateDelete(row.id, row.version),
    message: row => row
      ? t('page.system.fileTemplate.deleteConfirm', {
          name: recordName(row),
        })
      : '',
    successMessage: () => t('common.deleteSuccess'),
    onSuccess: refresh,
  })

  /** 启用或停用一条记录，其余内容按原值提交 */
  const status = useStatusAction<FileTemplateRecordRow>({
    api: (row, next: CommonStatus) => fetchFileTemplateUpdate(row.id, buildStatusToggleUpdateParams(row, next)),
    name: recordName,
    onSuccess: refresh,
  })

  /** 以继承的整组模板为基础在本工作区另存一份 */
  const override = useConfirmAction<FileTemplateGroup>({
    api: group => fetchFileTemplateGroupOverride({
      ...buildFileTemplateGroupParams(group),
      sourceMembers: group.records.map(withVersion),
    }),
    message: () => t('page.system.fileTemplate.overrideConfirm'),
    successMessage: () => t('page.system.fileTemplate.overrideSuccess'),
    onSuccess: refresh,
  })

  /** 删除本工作区这一组，回到继承的模板 */
  const restore = useConfirmAction<FileTemplateGroup>({
    api: group => fetchFileTemplateGroupRestore({
      ...buildFileTemplateGroupParams(group),
      members: group.records.map(withVersion),
    }),
    message: () => t('page.system.fileTemplate.restoreConfirm'),
    successMessage: () => t('page.system.fileTemplate.restoreSuccess'),
    onSuccess: refresh,
  })

  /**
   * 判断操作对象是否在执行中
   *
   * @param key 操作对象键
   * @returns 正在执行时为 true
   */
  function isBusy(key: string): boolean {
    return busyKey.value === key
  }

  /** 展开行里每条记录的操作 */
  const recordActions = computed(() => createFileTemplateRecordRowActions(t, {
    onDownload: row => download(row.group, row),
    onEdit: row => handleOpenEditSheet(row.group, row),
    onStatusChange: (row, next) => status.handleOpenDialog(row, next),
    onDelete: row => remove.handleOpenDialog(row),
    busy: row => isBusy(downloadKey(row)),
  }))

  /** 主行的操作，导入模板组另带唯一记录的操作 */
  const groupActions = computed(() => createFileTemplateGroupRowActions(t, {
    onAddVariant: handleOpenAddVariantSheet,
    onOverride: group => override.handleOpenDialog(group),
    onRestore: group => restore.handleOpenDialog(group),
    recordActions: recordActions.value,
  }))

  /** 全部业务按组折叠，单据和数据模板可展开查看各语言和格式 */
  const table = useDataTable<FileTemplateTableEntry>({
    tableKey: options.tableKey,
    data: tableRows,
    columns: computed(() => createFileTemplateColumns(t, {
      uiLocale: () => locale.value,
      localeLabel,
      moduleLabel,
      businessLabel,
      originLabel,
    })),
    rowCount: computed(() => tableRows.value.length),
    rowId: entry => entry.id,
    getSubRows: entry => entry.kind === 'business'
      ? entry.children
      : undefined,
    showIndex: false,
    paginationMode: 'client',
    getRowCanExpand: row => row.original.kind === 'business'
      || row.original.group.templateType !== FILE_TEMPLATE_TYPE.IMPORT,
    autoResetExpanded: false,
    initialColumnPinning: {
      end: ['actions'],
    },
  })

  /** 只在业务分组首次出现时自动展开，刷新列表时保留用户的折叠选择 */
  const knownBusinessRowIds = new Set<string>()

  watch(tableRows, (rows) => {
    if (businessFilter.value) {
      return
    }

    const currentExpanded = table.expanded.value

    if (currentExpanded === true) {
      return
    }

    const nextExpanded: Record<string, boolean> = { ...currentExpanded }

    let changed = false

    for (const row of rows) {
      if (row.kind === 'business' && !knownBusinessRowIds.has(row.id)) {
        knownBusinessRowIds.add(row.id)
        nextExpanded[row.id] = true
        changed = true
      }
    }

    if (changed) {
      table.expanded.value = nextExpanded
    }
  }, { immediate: true })

  // 在“全部业务”下搜索时，自动展开匹配的业务分组
  watch(keyword, (term) => {
    if (!term.trim() || businessFilter.value) {
      return
    }

    const currentExpanded = table.expanded.value

    if (currentExpanded === true) {
      return
    }

    const nextExpanded: Record<string, boolean> = { ...currentExpanded }

    let changed = false

    for (const row of tableRows.value) {
      if (row.kind === 'business' && !nextExpanded[row.id]) {
        nextExpanded[row.id] = true
        changed = true
      }
    }

    if (changed) {
      table.expanded.value = nextExpanded
    }
  })

  // 筛选条件变化时回到第一页，在“全部业务”下默认展开用户未操作过的分组
  watch([typeFilter, businessFilter, keyword], () => {
    table.resetPagination()
    if (!businessFilter.value) {
      const currentExpanded = table.expanded.value

      if (currentExpanded !== true) {
        const nextExpanded: Record<string, boolean> = { ...currentExpanded }

        let changed = false

        for (const row of tableRows.value) {
          if (row.kind === 'business' && nextExpanded[row.id] === undefined) {
            nextExpanded[row.id] = true
            changed = true
          }
        }

        if (changed) {
          table.expanded.value = nextExpanded
        }
      }
    }
  })

  return {
    loading: computed(() => query.isFetching.value),
    table: table.table,
    keyword,
    typeCounts,
    totalGroupCount,
    groupActions,
    recordActions,
    remove,
    status,
    override,
    restore,
    form,
    activeGroup,
    createType,
    activeTemplateType,
    handleOpenCreateSheet,
    handleOpenAddVariantSheet,
    handleOpenEditSheet,
    tenantTemplate: options.tenantTemplate,
    businessFilter,
    setBusinessFilter: (value: string) => { businessFilter.value = value },
    typeFilter,
    setTypeFilter: (value: TemplateTypeFilter) => { typeFilter.value = value },
    importBusinessOptions,
    documentBusinessOptions,
    datasetBusinessOptions,
    businessOptions,
    moduleLabel,
    businessLabel,
    localeLabel,
    originLabel,
    syncSheetContext,
    exportFields: computed(() => fieldsQuery.data.value ?? null),
    datasetTimeFields,
    purposes: computed(() => purposesQuery.data.value ?? []),
    purposesLoading: purposesQuery.isFetching,
    preview,
    uploading,
    uploadFile,
    uploadAndInspectDataset,
    download,
    isBusy,
    refresh,
  }
}

export type UseFileTemplatePageReturn = ReturnType<typeof useFileTemplatePage>
