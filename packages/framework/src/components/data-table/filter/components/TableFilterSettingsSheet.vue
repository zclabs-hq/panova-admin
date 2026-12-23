<script setup lang="ts">
import type { FilterOptionType, TableFilterFieldCandidateResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { DataTableRowAction } from '../../types'
import { Check, ListFilter, Pencil, Plus, Search, X } from '@lucide/vue'
import { FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { COMMON_STATUS, DICT_TYPE, FILTER_DEFAULT_VALUE_MODE, FILTER_OPERATOR, FILTER_OPTION_TYPE, FILTER_SUBMIT_TARGET, FILTER_VALUE_KIND, isEnabled, toCommonStatus } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { Switch } from '@panova/ui/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@panova/ui/components/ui/tooltip'
import { joinDisplayParts, toDisplayText } from '@panova/utils/display'
import { isEnumValue, isPresent, toInputString, toOptionalText } from '@panova/utils/value'
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DataTableRoot from '../../components/DataTableRoot.vue'
import DataTableRowActions from '../../components/DataTableRowActions.vue'
import DataTableTable from '../../components/DataTableTable.vue'
import { useDataTableCore } from '../../useDataTableCore'
import { injectTableFilterContext } from '../composables/useTableFilterContext'
import { FILTER_RELATIVE_DAYS_MAX } from '../constants'
import { isLayoutSpan, layoutSpanOptions } from '../filter-field-layout'
import { getFilterOperatorOptionLabel, isFilterOperator } from '../operators'
import {
  createTableFilterSettingsColumns,
  defaultValueSummary,
  operatorSummary,
  operatorTitle,
  optionKeyLabel,
  optionTypeLabel,
  relativeDaysText,
  submitTargetLabel,
} from '../settings-columns'

// 表格筛选字段的启用、默认值和布局
defineOptions({ name: 'TableFilterSettingsSheet' })

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 筛选运算符字典 */
const operatorDict = useDict(DICT_TYPE.FILTER_OPERATOR)

/** 选项来源字典 */
const optionTypeDict = useDict(DICT_TYPE.FILTER_OPTION_TYPE)

/** 提交位置字典 */
const submitTargetDict = useDict(DICT_TYPE.FILTER_SUBMIT_TARGET)

/** 字段配置的加载、编辑与保存状态，由筛选工厂随上下文创建 */
const settings = injectTableFilterContext().settings

/** 当前正在编辑的字段表单 */
const { form } = settings

/** 候选字段的搜索词 */
const keyword = shallowRef('')

/** 候选字段表格的列定义 */
const columns = computed(() => createTableFilterSettingsColumns(t))

/** 是 / 否开关列，编辑时显示开关，只读时显示文案 */
const SWITCH_COLUMNS: ReadonlyArray<{
  /** 列 ID，同时是表单里的字段名 */
  key: 'basicBarVisible' | 'basicBarPinned' | 'queryRequired' | 'filterActive'
  /** 列标题的国际化键 */
  labelKey: 'advancedFilter.defaultVisible' | 'advancedFilter.fixedField' | 'advancedFilter.queryRequired' | 'advancedFilter.filterEnabled'
  /** 开启时的只读文案 */
  onLabel: string
  /** 关闭时的只读文案 */
  offLabel: string
}> = Object.freeze([
  {
    key: 'basicBarVisible',
    labelKey: 'advancedFilter.defaultVisible',
    onLabel: 'common.yes',
    offLabel: 'common.no',
  },
  {
    key: 'basicBarPinned',
    labelKey: 'advancedFilter.fixedField',
    onLabel: 'common.yes',
    offLabel: 'common.no',
  },
  {
    key: 'queryRequired',
    labelKey: 'advancedFilter.queryRequired',
    onLabel: 'common.yes',
    offLabel: 'common.no',
  },
  {
    key: 'filterActive',
    labelKey: 'advancedFilter.filterEnabled',
    onLabel: 'common.enabled',
    offLabel: 'common.disabled',
  },
])

/** 按名称或字段标识过滤，再按已保存的展示顺序排列 */
const visibleCandidates = computed(() => {
  const query = keyword.value.trim().toLocaleLowerCase()

  const matched = query.length === 0
    ? settings.candidates.value
    : settings.candidates.value.filter(field =>
        field.label.toLocaleLowerCase().includes(query)
        || field.fieldKey.toLocaleLowerCase().includes(query)
        || (field.configuration?.fieldName ?? '').toLocaleLowerCase().includes(query)
        || (field.configuration?.i18nKey ?? field.i18nKey ?? '').toLocaleLowerCase().includes(query),
      )

  return matched.toSorted(compareFilterFieldOrder)
})

/** 字段配置列表的表格状态 */
const tableState = useDataTableCore<TableFilterFieldCandidateResult>({
  data: visibleCandidates,
  columns,
  showIndex: false,
  rowId: row => row.fieldKey,
  enableRowSelection: false,
  enableMultiRowSelection: false,
  enableColumnResizing: true,
  paginationMode: 'off',
})

/** 当前表单对应的字段能力 */
const currentCandidate = computed(() => settings.candidates.value
  .find(item => item.fieldKey === form.value?.fieldKey))

/** 当前字段允许的操作符选项 */
const operatorOptions = computed<SelectOption[]>(() => (currentCandidate.value?.allowedOperators ?? []).map(operator => ({
  label: getFilterOperatorOptionLabel(operatorDict.label, operator),
  value: operator,
})))

/** 本次表单保留的默认操作符选项 */
const defaultOperatorOptions = computed<SelectOption[]>(() => (form.value?.allowedOperators ?? []).map(operator => ({
  label: getFilterOperatorOptionLabel(operatorDict.label, operator),
  value: operator,
})))

/** 当前字段支持的选项来源 */
const optionSourceOptions = computed<SelectOption[]>(() => (currentCandidate.value?.valueSourceTypes ?? []).map(type => ({
  label: optionTypeDict.label(type),
  value: type,
})))

/** 筛选表达式与普通请求参数两种提交位置 */
const submitTargetOptions = computed<SelectOption[]>(() => submitTargetDict.options.value)

/** 基础栏宽度不能超过当前最大宽度 */
const spanOptions = computed(() => layoutSpanOptions(1, form.value?.basicBarMaxWidth ?? 2))

/** 最大宽度不能小于当前基础栏宽度 */
const spanMaxOptions = computed(() => layoutSpanOptions(form.value?.basicBarWidth ?? 2, 4))

/** 字典下拉同时按名称和编码搜索 */
const dictOptions = computed<SelectOption[]>(() => settings.dicts.value.map(dict => ({
  label: joinDisplayParts([dict.name, dict.code]),
  value: dict.code,
  searchText: `${dict.name} ${dict.code}`,
})))

/** 当前所选字典的选项；换字典后旧值不一定还在这份列表里 */
const dictEntryOptions = computed<SelectOption[]>(() => settings.dictEntries.value.map(item => ({
  label: item.label,
  value: item.value,
  searchText: `${item.label} ${item.value}`,
})))

/**
 * 判断当前行是否正在行内编辑
 * 同一时间只允许编辑一行，用 fieldKey 对上打开的表单
 * @param field 候选字段行
 */
function isEditing(field: TableFilterFieldCandidateResult) {
  return settings.formOpen.value && form.value?.fieldKey === field.fieldKey
}

/**
 * 已配置字段按 displayOrder 升序；尚未保存配置的字段没有顺序，排到最后
 * @param left 左侧候选字段
 * @param right 右侧候选字段
 */
function compareFilterFieldOrder(
  left: TableFilterFieldCandidateResult,
  right: TableFilterFieldCandidateResult,
) {
  const leftOrder = left.configuration?.displayOrder ?? Number.MAX_SAFE_INTEGER

  const rightOrder = right.configuration?.displayOrder ?? Number.MAX_SAFE_INTEGER

  if (leftOrder !== rightOrder) {
    return leftOrder - rightOrder
  }
  return left.fieldKey.localeCompare(right.fieldKey)
}

/**
 * 日期范围字段用“最近 N 天”，不是普通文本默认值
 * @param field 正在编辑的候选字段
 */
function isRelativeDateField(field: TableFilterFieldCandidateResult) {
  return (field.valueKind === FILTER_VALUE_KIND.DATE || field.valueKind === FILTER_VALUE_KIND.DATETIME)
    && (form.value?.defaultOperator === FILTER_OPERATOR.BETWEEN || form.value?.defaultOperator === FILTER_OPERATOR.NOT_BETWEEN)
}

/**
 * 最近天数只接受正整数；清掉或填错时不保留半成品
 * @param raw 输入框中的最近天数
 */
function handleRelativeDaysChange(raw: string | number) {
  const days = Number(raw)

  if (!Number.isInteger(days) || days < 1) {
    settings.updateForm({ defaultValue: undefined })
    return
  }

  settings.updateForm({
    defaultValue: { mode: FILTER_DEFAULT_VALUE_MODE.RELATIVE_DAYS, days },
  })
}

/**
 * 展示顺序只接受大于等于 0 的整数，输入过程中的非法值先忽略
 * @param raw 输入框中的展示顺序
 */
function handleDisplayOrderChange(raw: string | number) {
  const order = Number(raw)

  if (!Number.isInteger(order) || order < 0) {
    return
  }
  settings.updateForm({ displayOrder: order })
}

/**
 * 只接受页面筛选设置可选的选项来源，固定选项只给角色授权筛选使用
 * @param value 待判断的选项来源值
 */
function isFilterOptionType(value: string): value is FilterOptionType {
  return value === FILTER_OPTION_TYPE.NONE || value === FILTER_OPTION_TYPE.DICT
}

/**
 * 切换选项方式
 * 离开字典时字典编码和默认值都不再有意义，一起清掉
 * @param value 选项来源选择器的新值
 */
function handleOptionTypeChange(value: Nullable<string | number | boolean | ''>) {
  const valueSource = toOptionalText(value)

  const current = form.value

  if (valueSource == null || !isFilterOptionType(valueSource) || current == null) {
    return
  }

  settings.updateForm({
    valueSource,
    valueSourceKey: valueSource === FILTER_OPTION_TYPE.DICT
      ? current.valueSourceKey
      : '',
    defaultValue: valueSource === FILTER_OPTION_TYPE.DICT
      ? current.defaultValue
      : undefined,
  })
}

/**
 * 换字典后旧默认值作废，清空即可
 * @param value 字典选择器的新值
 */
function handleDictionaryChange(value: Nullable<string | number | boolean | ''>) {
  const valueSourceKey = toOptionalText(value)

  if (valueSourceKey != null) {
    settings.updateForm({ valueSourceKey, defaultValue: null })
  }
}

/**
 * 仅把有效操作符写回当前表单
 * @param value 默认操作符选择器的新值
 */
function handleDefaultOperatorChange(value: Nullable<string | number | boolean | ''>) {
  const operator = toOptionalText(value)

  if (operator != null && isFilterOperator(operator)) {
    settings.updateForm({ defaultOperator: operator })
  }
}

/**
 * 基础栏宽度不能超过已设的最大宽度
 * @param value 基础栏宽度选择器的新值
 */
function handleLayoutSpanChange(value: Nullable<string | number | boolean | ''>) {
  const current = form.value

  const span = Number(value)

  if (current == null || !isLayoutSpan(span) || span > current.basicBarMaxWidth) {
    return
  }
  settings.updateForm({ basicBarWidth: span })
}

/**
 * 基础栏最大宽度不能小于当前宽度
 * @param value 基础栏最大宽度选择器的新值
 */
function handleLayoutSpanMaxChange(value: Nullable<string | number | boolean | ''>) {
  const current = form.value

  const spanMax = Number(value)

  if (current == null || !isLayoutSpan(spanMax) || spanMax < current.basicBarWidth) {
    return
  }
  settings.updateForm({ basicBarMaxWidth: spanMax })
}

/**
 * 查询参数不进入 WHERE 授权表达式，切换提交位置时同步关闭授权过滤
 * @param value 提交位置选择器的新值
 */
function handleSubmitTargetChange(value: Nullable<string | number | boolean | ''>) {
  const submitTarget = toOptionalText(value)

  if (isEnumValue(FILTER_SUBMIT_TARGET, submitTarget)) {
    settings.updateForm({
      submitTarget,
      ...(submitTarget === FILTER_SUBMIT_TARGET.QUERY
        ? { dataScopeFilterable: COMMON_STATUS.DISABLED }
        : {}),
    })
  }
}

/**
 * 行操作：编辑中显示保存/取消，其余行在有人编辑时先锁住
 * @param field 候选字段行
 */
function actionsForField(
  field: TableFilterFieldCandidateResult,
): DataTableRowAction<TableFilterFieldCandidateResult>[] {
  // 编辑中的行把操作位换成保存和取消，其他行在表单关闭前保持不可编辑
  if (isEditing(field)) {
    return [
      {
        key: 'save',
        tip: t('common.save'),
        icon: Check,
        disabled: () => settings.saving.value || (form.value?.allowedOperators.length ?? 0) === 0,
        onClick: () => {
          void settings.submit()
        },
      },
      {
        key: 'cancel',
        tip: t('common.cancel'),
        icon: X,
        disabled: () => settings.saving.value,
        onClick: settings.hideForm,
      },
    ]
  }

  const editLabel = field.configuration == null
    ? t('advancedFilter.enableField')
    : t('common.edit')

  return [
    {
      key: 'edit',
      tip: editLabel,
      icon: field.configuration == null
        ? Plus
        : Pencil,
      disabled: () => settings.formOpen.value || settings.saving.value,
      onClick: () => settings.openFieldForm(field),
    },
  ]
}

/**
 * 关闭设置抽屉时清掉本次搜索和未提交的行内编辑
 * @param open 设置抽屉的新开关状态
 */
function handleSettingsOpen(open: boolean) {
  settings.setOpen(open)
  if (!open) {
    // 下次打开从完整候选列表开始，不带上这次的搜索和半成品表单
    keyword.value = ''
    settings.hideForm()
  }
}
</script>

<template>
  <Tooltip v-if="authStore.hasPerm('sys:table-filter-field:page')">
    <TooltipTrigger as-child>
      <ActionIconButton
        :label="t('advancedFilter.filterSettings')"
        :tight="false"
        :tooltip="false"
        variant="outline"
        @click="settings.openSettings"
      >
        <ListFilter aria-hidden="true" />
      </ActionIconButton>
    </TooltipTrigger>
    <TooltipContent>{{ t('advancedFilter.filterSettings') }}</TooltipContent>
  </Tooltip>

  <FormSheet
    :open="settings.open.value"
    :title="t('advancedFilter.filterSettings')"
    :description="t('advancedFilter.sheetDescription')"
    width="full"
    :hide-footer="true"
    content-class="col min-h-0 flex-1 overflow-hidden p-base gap-tight"
    @update:open="handleSettingsOpen"
    @cancel="handleSettingsOpen(false)"
  >
    <div v-if="settings.candidatesError.value != null" class="row gap-tight text-xs text-destructive">
      {{ t('advancedFilter.candidatesLoadFailed') }}
      <Button type="button" variant="ghost" size="sm" @click="settings.retryCandidates">
        {{ t('common.retry') }}
      </Button>
    </div>

    <template v-else>
      <div class="row flex-wrap gap-tight">
        <TextInput
          v-model="keyword"
          :placeholder="t('advancedFilter.searchFieldPlaceholder')"
          :aria-label="t('advancedFilter.searchFieldPlaceholder')"
          class="max-w-80"
        >
          <template #prefix>
            <Search class="size-4 text-muted-foreground" aria-hidden="true" />
          </template>
        </TextInput>
      </div>

      <DataTableRoot
        class="min-h-0 flex-1 gap-0"
        content-class="min-h-0"
      >
        <DataTableTable
          :table="tableState.table"
          :loading="settings.candidatesLoading.value"
          :show-footer="false"
          size="sm"
        >
          <template #cell-fieldName="{ row }">
            <TextInput
              v-if="isEditing(row)"
              input-class="h-control-tight"
              :model-value="form?.fieldName"
              :aria-label="t('advancedFilter.displayName')"
              @update:model-value="value => settings.updateForm({ fieldName: String(value) })"
            />
            <span v-else class="truncate font-medium">{{ row.configuration?.fieldName ?? row.label }}</span>
          </template>

          <template #cell-i18nKey="{ row }">
            <TextInput
              v-if="isEditing(row)"
              input-class="h-control-tight"
              :model-value="form?.i18nKey"
              :placeholder="t('advancedFilter.i18nKeyPlaceholder')"
              :aria-label="t('advancedFilter.i18nKey')"
              @update:model-value="value => settings.updateForm({ i18nKey: String(value) })"
            />
            <span v-else class="truncate text-muted-foreground">
              {{ isPresent(row.configuration?.i18nKey) ? row.configuration.i18nKey : toDisplayText(row.i18nKey) }}
            </span>
          </template>

          <template #cell-fieldKey="{ row }">
            <span class="truncate text-muted-foreground">{{ row.fieldKey }}</span>
          </template>

          <template #cell-displayOrder="{ row }">
            <TextInput
              v-if="isEditing(row)"
              input-class="h-control-tight"
              type="number"
              min="0"
              :model-value="form?.displayOrder"
              :aria-label="t('fields.sort')"
              @update:model-value="handleDisplayOrderChange"
            />
            <span v-else>{{ toDisplayText(row.configuration?.displayOrder) }}</span>
          </template>

          <template #cell-allowedOperators="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :multiple="true"
              :model-value="form?.allowedOperators"
              :options="operatorOptions"
              clearable
              :placeholder="t('advancedFilter.operatorPlaceholder')"
              :search-placeholder="t('advancedFilter.searchOperator')"
              :aria-label="t('advancedFilter.allowedOperators')"
              @update:model-value="value => settings.setOperators(Array.isArray(value) ? value.map(item => String(item)) : [])"
            />
            <span v-else class="truncate text-muted-foreground" :title="operatorTitle(t, operatorDict.label, row)">
              {{ operatorSummary(t, operatorDict.label, row) }}
            </span>
          </template>

          <template #cell-defaultOperator="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :model-value="form?.defaultOperator"
              :options="defaultOperatorOptions"
              :aria-label="t('advancedFilter.defaultOperator')"
              @update:model-value="handleDefaultOperatorChange"
            />
            <template v-else>
              {{ getFilterOperatorOptionLabel(operatorDict.label, row.configuration?.defaultOperator ?? row.defaultOperator) }}
            </template>
          </template>

          <template #cell-valueSource="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :model-value="form?.valueSource"
              :options="optionSourceOptions"
              search-mode="none"
              :disabled="optionSourceOptions.length <= 1"
              :aria-label="t('advancedFilter.optionSource')"
              @update:model-value="handleOptionTypeChange"
            />
            <span v-else>{{ optionTypeLabel(optionTypeDict.label, row) }}</span>
          </template>

          <template #cell-valueSourceKey="{ row }">
            <OptionSelect
              v-if="isEditing(row) && form?.valueSource === FILTER_OPTION_TYPE.DICT"
              size="xs"
              :model-value="form?.valueSourceKey"
              :options="dictOptions"
              search-mode="local"
              :placeholder="t('advancedFilter.selectDictionary')"
              :search-placeholder="t('advancedFilter.searchDictionary')"
              :aria-label="t('advancedFilter.dataDictionary')"
              @update:model-value="handleDictionaryChange"
            />
            <span v-else-if="isEditing(row)">-</span>
            <span v-else class="truncate text-muted-foreground" :title="optionKeyLabel(row, settings.dicts.value)">
              {{ optionKeyLabel(row, settings.dicts.value) }}
            </span>
          </template>

          <template #cell-defaultValue="{ row }">
            <TextInput
              v-if="isEditing(row) && isRelativeDateField(row)"
              input-class="h-control-tight"
              type="number"
              min="1"
              :max="FILTER_RELATIVE_DAYS_MAX"
              :model-value="relativeDaysText(form?.defaultValue)"
              :placeholder="t('advancedFilter.relativeDaysPlaceholder')"
              :aria-label="t('advancedFilter.defaultValue')"
              @update:model-value="handleRelativeDaysChange"
            />
            <OptionSelect
              v-else-if="isEditing(row) && form?.valueSource === FILTER_OPTION_TYPE.DICT"
              size="xs"
              :model-value="toInputString(form?.defaultValue)"
              :options="dictEntryOptions"
              search-mode="local"
              :clearable="true"
              :placeholder="t('advancedFilter.defaultValue')"
              :search-placeholder="t('common.searchPlaceholder')"
              :aria-label="t('advancedFilter.defaultValue')"
              @update:model-value="value => settings.updateForm({ defaultValue: isPresent(value) ? value : undefined })"
            />
            <TextInput
              v-else-if="isEditing(row) && row.valueKind !== FILTER_VALUE_KIND.BOOLEAN"
              input-class="h-control-tight"
              :model-value="toInputString(form?.defaultValue)"
              :placeholder="t('advancedFilter.defaultValue')"
              :aria-label="t('advancedFilter.defaultValue')"
              @update:model-value="value => settings.updateForm({ defaultValue: String(value).trim().length === 0 ? undefined : String(value) })"
            />
            <span v-else class="truncate text-muted-foreground">{{ defaultValueSummary(t, row) }}</span>
          </template>

          <template #cell-submitTarget="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :model-value="form?.submitTarget"
              :options="submitTargetOptions"
              search-mode="none"
              :aria-label="t('advancedFilter.submitTarget')"
              @update:model-value="handleSubmitTargetChange"
            />
            <span v-else>{{ submitTargetLabel(submitTargetDict.label, row) }}</span>
          </template>

          <template #cell-basicBarWidth="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :model-value="form?.basicBarWidth"
              :options="spanOptions"
              search-mode="none"
              :aria-label="t('advancedFilter.layoutSpan')"
              @update:model-value="handleLayoutSpanChange"
            />
            <span v-else>{{ toDisplayText(row.configuration?.basicBarWidth ?? row.basicBarWidth) }}</span>
          </template>

          <template #cell-basicBarMaxWidth="{ row }">
            <OptionSelect
              v-if="isEditing(row)"
              size="xs"
              :model-value="form?.basicBarMaxWidth"
              :options="spanMaxOptions"
              search-mode="none"
              :aria-label="t('advancedFilter.layoutSpanMax')"
              @update:model-value="handleLayoutSpanMaxChange"
            />
            <span v-else>{{ toDisplayText(row.configuration?.basicBarMaxWidth ?? row.basicBarMaxWidth) }}</span>
          </template>

          <template v-for="column in SWITCH_COLUMNS" :key="column.key" #[`cell-${column.key}`]="{ row }">
            <div class="row-center">
              <Switch
                v-if="isEditing(row)"
                :model-value="isEnabled(form?.[column.key])"
                :aria-label="t(column.labelKey)"
                @update:model-value="value => settings.updateForm({ [column.key]: toCommonStatus(value) })"
              />
              <span v-else class="text-caption-muted">
                {{ row.configuration != null && isEnabled(row.configuration[column.key]) ? t(column.onLabel) : t(column.offLabel) }}
              </span>
            </div>
          </template>

          <template #cell-actions="{ row }">
            <DataTableRowActions :row="row" :actions="actionsForField(row)" class="justify-center" />
          </template>
        </DataTableTable>
      </DataTableRoot>
    </template>
  </FormSheet>
</template>
