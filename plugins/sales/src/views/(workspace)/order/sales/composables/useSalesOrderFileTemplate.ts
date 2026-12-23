import type {
  ExportFilterCondition,
  FileTemplateExportPreviewRequest,
  FileTemplateExportRecord,
} from '@panova/framework/components/file-template'
import type { SalesOrderPageParams, SalesOrderResult } from '#/service/api'
import { FILTER_EXPRESSION_NODE_TYPE, FILTER_OPERATOR } from '@panova/framework/enums'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toNullableText } from '@panova/utils/value'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  fetchSalesOrderDatasetExport,
  fetchSalesOrderExport,
  fetchSalesOrderExportPreview,
} from '#/service/api'

/** 订单导入导出所需的列表状态和显示方法 */
export interface SalesOrderFileTemplateSource {
  /** 当前勾选的行，不保证勾选顺序 */
  selection: () => SalesOrderResult[]
  /** 列表当前已应用的筛选条件与排序 */
  query: () => SalesOrderPageParams
  /** 订单单号后面的简要说明，如组织、单据类型和金额 */
  summaryOf: (row: SalesOrderResult) => string
  /** 单据类型字段是否对当前用户可见 */
  billTypeVisible: () => boolean
  /** 按单据类型字典值翻译为显示文案 */
  billTypeLabel: (value: string) => string
}

/**
 * 在导出弹框中按需预览单张销售订单
 *
 * @param recordId 预览的订单 ID
 * @param params 模板编码、语言、格式与水印参数
 * @param signal 取消信号
 * @returns 生成的预览文件
 */
const previewSalesOrderRecord: FileTemplateExportPreviewRequest = (recordId, params, signal) =>
  fetchSalesOrderExportPreview(recordId, params, signal)

/**
 * 管理销售订单导入、单据导出和数据导出的弹框及提交参数
 *
 * @param source 列表的勾选记录、筛选条件、字段可见性与订单摘要方法
 * @returns 弹框状态、预设语言、勾选单据、列表筛选标签及接口回调
 */
export function useSalesOrderFileTemplate(source: SalesOrderFileTemplateSource) {
  const { t } = useI18n()

  const { state: importOpen, setTrue: showImport } = useBoolean()

  const { state: exportOpen, setTrue: showExport } = useBoolean()

  const { state: datasetExportOpen, setTrue: showDatasetExport } = useBoolean()

  /** 从快速导出弹层点击「更多选项…」时带入的预设导出语言 */
  const exportInitialLocale = shallowRef<string>()

  /** 打开数据导出弹框时，记录订单列表已生效的筛选条件 */
  const datasetQuery = shallowRef<Partial<SalesOrderPageParams>>({})

  // 表格只给出当前勾选集合，这里记住先后顺序，取消后重新勾选的订单排到末尾
  const ordered = shallowRef(new Map<string, SalesOrderResult>())

  watch(source.selection, (rows) => {
    const current = new Map(rows.map(row => [row.id, row]))

    const next = new Map([...ordered.value].filter(([id]) => current.has(id)))

    current.forEach((row, id) => {
      if (!next.has(id))
        next.set(id, row)
    })
    ordered.value = next
  }, { flush: 'sync' })

  /** 按勾选顺序排列的订单 */
  const records = computed<FileTemplateExportRecord[]>(() => [
    ...ordered.value.values(),
  ].map(row => ({
    id: row.id,
    no: row.billNo,
    summary: source.summaryOf(row),
  })))

  /** 将单号和当前用户可见的单据类型转为可选筛选条件，均按 EQ 精确匹配 */
  const filterConditions = computed<ExportFilterCondition[]>(() => {
    const conditions: ExportFilterCondition[] = []

    const billNo = toNullableText(datasetQuery.value.billNo)

    if (billNo) {
      conditions.push({
        id: 'billNo',
        label: t('fields.billNo'),
        valueLabel: billNo,
        node: {
          nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
          fieldKey: 'billNo',
          operator: FILTER_OPERATOR.EQ,
          value: billNo,
        },
      })
    }

    const billType = source.billTypeVisible()
      ? toNullableText(datasetQuery.value.billType)
      : null

    if (billType) {
      conditions.push({
        id: 'billType',
        label: t('fields.billType'),
        valueLabel: source.billTypeLabel(billType) || billType,
        node: {
          nodeType: FILTER_EXPRESSION_NODE_TYPE.RULE,
          fieldKey: 'billType',
          operator: FILTER_OPERATOR.EQ,
          value: billType,
        },
      })
    }

    return conditions
  })

  /** 打开导入弹框 */
  function handleOpenImportDialog() {
    showImport()
  }

  /**
   * 打开单据导出完整弹框
   *
   * @param options 预设参数
   * @param options.locale 由快速弹层带入的预设语言
   */
  function handleOpenExportDialog(options?: { locale?: string }) {
    exportInitialLocale.value = options?.locale
    showExport()
  }

  /** 打开数据导出弹框前读取已生效的列表条件，忽略尚未提交的筛选值 */
  function handleOpenDatasetExportDialog() {
    datasetQuery.value = source.query()
    showDatasetExport()
  }

  return {
    importOpen,
    exportOpen,
    datasetExportOpen,
    exportInitialLocale,
    records,
    filterConditions,
    handleOpenImportDialog,
    handleOpenExportDialog,
    handleOpenDatasetExportDialog,
    submitExport: fetchSalesOrderExport,
    submitDatasetExport: fetchSalesOrderDatasetExport,
    previewRecord: previewSalesOrderRecord,
  }
}
