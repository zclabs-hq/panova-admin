import type { CodeRuleResult, CodeSequenceSetItemParams } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { CODE_RESET_CYCLE } from '@panova/framework/enums'
import { fetchCodeSequenceList, fetchCodeSequenceUpdate } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** 设置流水值弹层中的一行，已有计数的周期值和维度值不可改 */
export interface SequenceRow extends Omit<CodeSequenceSetItemParams, 'currentValue'> {
  /** 是否来自已有计数，新增行为 false */
  existing: boolean
  /** 已有计数的原流水值，新增行为 null */
  originalValue: Nullable<number>
  /** 编辑中的流水值 */
  currentValue: Nullable<number>
  /** 已读到的下一个编号，新增行为空 */
  nextCode: string
}

/** 各重置周期的周期值示例，作为输入提示 */
const PERIOD_VALUE_EXAMPLES: Record<CODE_RESET_CYCLE, string> = {
  [CODE_RESET_CYCLE.NONE]: '',
  [CODE_RESET_CYCLE.DAY]: '20261011',
  [CODE_RESET_CYCLE.WEEK]: '2026W41',
  [CODE_RESET_CYCLE.MONTH]: '202610',
  [CODE_RESET_CYCLE.YEAR]: '2026',
}

/** 设置流水值的依赖 */
interface UseCodeRuleSequenceOptions {
  /** 平台代管的租户 ID，省略时操作当前工作区自己的计数 */
  tenantId: Ref<string | undefined>
  /** 查询缓存键前缀，随规则类别、租户和登录身份变化 */
  scope: Ref<(string | number | boolean)[]>
}

/**
 * 判断一行是否需要提交，新增行总是提交，已有行改动后才提交
 *
 * @param row 计数行
 * @returns 是否需要提交
 */
export function isSequenceRowDirty(row: SequenceRow): boolean {
  return !row.existing || row.currentValue !== row.originalValue
}

/**
 * 设置流水值弹层，读取已有计数行，可调大已有值或添加新行，提交有修改的行，校验交给后端
 *
 * @param options 依赖选项
 * @returns 弹层状态、计数行与操作方法
 */
export function useCodeRuleSequence(options: UseCodeRuleSequenceOptions) {
  const { t } = useI18n()

  /** 弹层打开状态 */
  const { state: open, setTrue: showDialog, setFalse: hideDialog } = useBoolean()

  /** 提交中，防重复提交 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 正在设置流水值的规则 */
  const rule = shallowRef<Nullable<CodeRuleResult>>(null)

  /** 可编辑的计数行 */
  const rows = ref<SequenceRow[]>([])

  /** 规则的计数维度 */
  const dimensionCodes = computed(() => rule.value?.sequenceDimensions ?? [])

  /** 是否按周期重置，不重置时周期值为空 */
  const hasPeriod = computed(() => (rule.value?.resetCycle ?? CODE_RESET_CYCLE.NONE) !== CODE_RESET_CYCLE.NONE)

  /** 周期值的输入提示 */
  const periodPlaceholder = computed(() => PERIOD_VALUE_EXAMPLES[rule.value?.resetCycle ?? CODE_RESET_CYCLE.NONE])

  /** 是否存在待提交的修改 */
  const hasChanges = computed(() => rows.value.some(isSequenceRowDirty))

  /** 已有计数行，每次打开弹层都重新读取 */
  const query = useQuery({
    queryKey: computed(() => [...options.scope.value, 'sequence', rule.value?.ruleCode ?? '']),
    queryFn: ({ signal }) => fetchCodeSequenceList(rule.value?.ruleCode ?? '', options.tenantId.value, { signal }),
    enabled: computed(() => open.value && rule.value != null),
    staleTime: 0,
  })

  // 每次读到计数后重建可编辑行；重新打开同一规则时内容没变，结构共享会沿用原数据引用，
  // 只看 data 不会触发；按成功读取的时间一并监听，保证每次请求完成都回填
  watch(
    [
      () => query.data.value,
      () => query.dataUpdatedAt.value,
    ],
    ([data]) => {
      rows.value = (data ?? []).map(item => ({
        existing: true,
        periodValue: item.periodValue,
        dimensions: { ...item.dimensions },
        originalValue: item.currentValue,
        currentValue: item.currentValue,
        nextCode: item.nextCode ?? '',
      }))
    },
    { immediate: true },
  )

  /**
   * 维度的显示名称，找不到变量时显示编码
   *
   * @param code 变量编码
   * @returns 显示名称
   */
  function dimensionLabel(code: string): string {
    return rule.value?.variables.find(item => item.code === code)?.displayName ?? code
  }

  /**
   * 打开规则的设置流水值弹层
   *
   * @param target 目标规则
   */
  function handleOpenDialog(target: CodeRuleResult) {
    rule.value = target
    rows.value = []
    showDialog()
  }

  /** 关闭弹层，丢弃未提交的修改 */
  function handleCloseDialog() {
    hideDialog()
    rows.value = []
  }

  /** 添加新计数行 */
  function addRow() {
    rows.value.push({
      existing: false,
      periodValue: '',
      dimensions: Object.fromEntries(dimensionCodes.value.map(code => [code, ''])),
      originalValue: null,
      currentValue: null,
      nextCode: '',
    })
  }

  /**
   * 修改一行的字段
   *
   * @param index 行下标
   * @param patch 要覆盖的字段
   */
  function updateRow(index: number, patch: Partial<SequenceRow>) {
    rows.value = rows.value.map((row, i) => i === index
      ? {
          ...row,
          ...patch,
        }
      : row)
  }

  /**
   * 删除未保存的新增行
   *
   * @param index 行下标
   */
  function removeRow(index: number) {
    rows.value = rows.value.filter((row, i) => i !== index || row.existing)
  }

  /** 提交有修改的行，成功后重读计数，失败由请求错误提示显示 */
  async function handleSubmit() {
    const target = rule.value

    if (!target) {
      return
    }
    startSubmit()
    try {
      await fetchCodeSequenceUpdate({
        ruleCode: target.ruleCode,
        items: rows.value.filter(isSequenceRowDirty).map(row => ({
          periodValue: hasPeriod.value
            ? row.periodValue.trim()
            : '',
          dimensions: Object.fromEntries(dimensionCodes.value.map(code => [
            code,
            (row.dimensions[code] ?? '').trim(),
          ])),
          currentValue: row.currentValue ?? 0,
        })),
      }, options.tenantId.value)
      toast.success(t('page.system.codeRule.sequence.saveSuccess'))
      await query.refetch()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    open,
    rule,
    rows,
    loading: computed(() => query.isFetching.value),
    submitting,
    dimensionCodes,
    hasPeriod,
    periodPlaceholder,
    hasChanges,
    dimensionLabel,
    handleOpenDialog,
    handleCloseDialog,
    addRow,
    updateRow,
    removeRow,
    handleSubmit,
  }
}

export type UseCodeRuleSequenceReturn = ReturnType<typeof useCodeRuleSequence>
