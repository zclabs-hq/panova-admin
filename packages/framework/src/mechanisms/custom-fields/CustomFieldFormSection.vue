<script setup lang="ts">
import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { FormDatePicker, FormField, FormGrid, FormSection } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { customFieldPermissionKey, isCustomFieldEditable, isFieldHidden } from '@panova/framework/mechanisms/field-permission'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { withRequiredBooleanDefaults } from './defaults'

interface Props {
  /** 当前业务实体可见的自定义字段定义列表 */
  defs: readonly TableCustomFieldResult[]
  /** 当前表格的字段权限索引，用于隐藏无权查看或禁用只读字段 */
  fieldPermissions?: IndexedTableFieldPermissions
  /** 分组标题，不传时使用框架默认扩展字段标题 */
  title?: string
  /** 是否整体禁用输入控件 */
  disabled?: boolean
  /** 按字段键索引的校验错误文案 */
  errors?: Readonly<Record<string, string[]>>
}

// 自定义字段表单分组，按字段定义渲染 7 种字段类型对应的输入控件
defineOptions({ name: 'CustomFieldFormSection' })

const props = withDefaults(defineProps<Props>(), {
  fieldPermissions: undefined,
  title: undefined,
  disabled: false,
  errors: () => ({}),
})

/** 扩展字段键值映射，按 fieldKey 读写 */
const modelValue = defineModel<Record<string, unknown>>({
  default: () => ({}),
})

const { t } = useI18n()

/** 运行时按字段配置的字典编码读取选项 */
const dict = useDict()

/** 表单字段标签与控件关联的稳定前缀 */
const sectionId = useId()

/** 分组展示标题 */
const sectionTitle = computed(() => props.title ?? t('customField.sectionTitle'))

/** 过滤掉当前用户隐藏的受控自定义字段 */
const visibleDefs = computed(() =>
  props.defs.filter(def => !def.permissionControlled
    || !isFieldHidden(props.fieldPermissions, customFieldPermissionKey(def.fieldKey))),
)

/**
 * 判断单个自定义字段是否禁用
 *
 * @param def 自定义字段定义
 * @returns 整体禁用或受控字段不可编辑时返回 true
 */
function isDefDisabled(def: TableCustomFieldResult): boolean {
  return props.disabled || !isCustomFieldEditable(def, props.fieldPermissions)
}

/**
 * 读取输入框和下拉框的显示值，已有数值转为文本
 *
 * @param fieldKey 字段键
 * @returns 字符串值，缺失时为空字符串
 */
function readStringValue(fieldKey: string): string {
  const value = modelValue.value[fieldKey]

  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number') {
    return String(value)
  }
  return ''
}

/**
 * 读取布尔字段的开关值
 *
 * @param fieldKey 字段键
 * @returns 布尔状态，仅 true 时返回 true
 */
function readBooleanValue(fieldKey: string): boolean {
  return modelValue.value[fieldKey] === true
}

/**
 * 将静态选项数组转成下拉选项列表
 *
 * @param options 字段定义中的静态选项文本列表
 * @returns 供 OptionSelect 显示的选项
 */
function toStaticOptions(options?: readonly string[]): SelectOption[] {
  return (options ?? []).map(option => ({
    label: option,
    value: option,
  }))
}

/**
 * 按字段类型读取下拉选项：字典字段读取实时字典项，静态单选字段转换配置选项
 *
 * @param def 自定义字段定义
 * @returns 供 OptionSelect 显示的选项列表
 */
function optionsForField(def: TableCustomFieldResult): SelectOption[] {
  return def.fieldType === CUSTOM_FIELD_TYPE.DICT
    ? dict.optionsOf(def.dictCode ?? '')
    : toStaticOptions(def.options)
}

/**
 * 写入单个自定义字段值；空值时从映射中移除对应键
 *
 * @param fieldKey 字段键
 * @param next 目标值
 */
function updateField(fieldKey: string, next: unknown) {
  const draft: Record<string, unknown> = { ...modelValue.value }

  if (next === undefined || next === '') {
    delete draft[fieldKey]
  }
  else {
    draft[fieldKey] = next
  }
  modelValue.value = draft
}

// 可编辑的必填开关初始显示为「否」，把缺失值补为 false，保证不操作开关也能提交
watch(
  [
    visibleDefs,
    () => modelValue.value,
    () => props.disabled,
    () => props.fieldPermissions,
  ],
  ([defs, values, disabled, permissions]) => {
    if (disabled || defs.length === 0) {
      return
    }

    const next = withRequiredBooleanDefaults(values, defs, permissions)

    if (next !== values) {
      modelValue.value = next
    }
  },
  { immediate: true },
)
</script>

<template>
  <FormSection v-if="visibleDefs.length > 0" :title="sectionTitle">
    <FormGrid>
      <FormField
        v-for="def in visibleDefs"
        :id="`${sectionId}-${def.fieldKey}`"
        :key="def.fieldKey"
        v-slot="{ control }"
        :label="def.label"
        :required="def.required"
        :errors="props.errors[def.fieldKey]"
      >
        <TextInput
          v-if="def.fieldType === CUSTOM_FIELD_TYPE.TEXT"
          v-bind="control"
          :model-value="readStringValue(def.fieldKey)"
          :disabled="isDefDisabled(def)"
          :placeholder="t('fields.inputPlaceholder', { label: def.label })"
          @update:model-value="(v) => updateField(def.fieldKey, String(v ?? ''))"
        />

        <!-- 数值用文本控件录入，避免 Vue 在校验前将长整数或小数转为浮点数 -->
        <TextInput
          v-else-if="def.fieldType === CUSTOM_FIELD_TYPE.NUMBER || def.fieldType === CUSTOM_FIELD_TYPE.DECIMAL"
          v-bind="control"
          :inputmode="def.fieldType === CUSTOM_FIELD_TYPE.NUMBER ? 'numeric' : 'decimal'"
          :model-value="readStringValue(def.fieldKey)"
          :disabled="isDefDisabled(def)"
          :placeholder="t('fields.inputPlaceholder', { label: def.label })"
          @update:model-value="(v) => updateField(def.fieldKey, String(v).trim())"
        />

        <FormDatePicker
          v-else-if="def.fieldType === CUSTOM_FIELD_TYPE.DATE"
          v-bind="control"
          :model-value="readStringValue(def.fieldKey)"
          :disabled="isDefDisabled(def)"
          :placeholder="t('fields.selectPlaceholder', { label: def.label })"
          @update:model-value="(v) => updateField(def.fieldKey, v)"
        />

        <div v-else-if="def.fieldType === CUSTOM_FIELD_TYPE.BOOLEAN" class="row h-control gap-tight">
          <Switch
            v-bind="control"
            :model-value="readBooleanValue(def.fieldKey)"
            :disabled="isDefDisabled(def)"
            @update:model-value="(v) => updateField(def.fieldKey, Boolean(v))"
          />
          <span class="text-description-muted">
            {{ readBooleanValue(def.fieldKey) ? t('common.yes') : t('common.no') }}
          </span>
        </div>

        <OptionSelect
          v-else-if="def.fieldType === CUSTOM_FIELD_TYPE.SELECT || def.fieldType === CUSTOM_FIELD_TYPE.DICT"
          v-bind="control"
          :model-value="readStringValue(def.fieldKey)"
          :options="optionsForField(def)"
          :disabled="isDefDisabled(def)"
          :clearable="!def.required"
          :placeholder="t('fields.selectPlaceholder', { label: def.label })"
          @update:model-value="(v) => updateField(def.fieldKey, String(v ?? ''))"
        />
      </FormField>
    </FormGrid>
  </FormSection>
</template>
