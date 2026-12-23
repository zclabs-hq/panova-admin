<script setup lang="ts">
import type { DataTableFilterOption } from '@panova/framework/components/data-table'
import type { RecordFormApi } from '@panova/framework/mechanisms/record'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { SandboxUserFormValues } from '../shared'
import { FormField, FormGrid, FormSection } from '@panova/framework/components/form'
import { fieldErrors } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { isOneOf } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'
import { roleOptions, SANDBOX_USER_ROLES, SANDBOX_USER_STATUSES, statusOptions, teamOptions } from '../shared'

// 编辑演示用户的姓名、邮箱、角色、状态、团队和城市
defineOptions({ name: 'SandboxUserFields' })

const props = defineProps<Props>()

interface Props {
  /** 记录页按配置创建的表单实例 */
  form: RecordFormApi<SandboxUserFormValues>
  /** 字段 ID 前缀，提交校验失败时用于定位字段 */
  formId: string
}

const { t } = useI18n()

/** 父组件提供的表单状态 */
const form = props.form

/**
 * 表格列的筛选选项转成下拉选项，值统一为字符串
 *
 * @param options 表格列的筛选选项
 * @returns 下拉选项
 */
function toSelectOptions(options: DataTableFilterOption[]): SelectOption<string>[] {
  return options.map(option => ({
    label: option.label,
    value: String(option.value),
  }))
}

/** 角色下拉选项 */
const roleSelectOptions = toSelectOptions(roleOptions)

/** 状态下拉选项 */
const statusSelectOptions = toSelectOptions(statusOptions)

/** 团队下拉选项 */
const teamSelectOptions = toSelectOptions(teamOptions)
</script>

<template>
  <!-- 基本信息：两列排布，小屏自动变为单列 -->
  <FormSection :title="t('form.section.basic')">
    <FormGrid>
      <form.Field name="name">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" :label="t('fields.name')" required :errors="fieldErrors(field)">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
              @update:model-value="(v) => field.handleChange(String(v))"
              @blur="field.handleBlur"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="email">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" :label="t('fields.email')" required :errors="fieldErrors(field)">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('fields.inputPlaceholder', { label: t('fields.email') })"
              @update:model-value="(v) => field.handleChange(String(v))"
              @blur="field.handleBlur"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="role">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" label="角色" required :errors="fieldErrors(field)">
            <OptionSelect
              v-bind="control"
              :model-value="field.state.value"
              :options="roleSelectOptions"
              @update:model-value="(v) => isOneOf(SANDBOX_USER_ROLES, v) && field.handleChange(v)"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="status">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')" required :errors="fieldErrors(field)">
            <OptionSelect
              v-bind="control"
              :model-value="field.state.value"
              :options="statusSelectOptions"
              search-mode="none"
              @update:model-value="(v) => isOneOf(SANDBOX_USER_STATUSES, v) && field.handleChange(v)"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="team">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" label="团队" required :errors="fieldErrors(field)">
            <OptionSelect
              v-bind="control"
              :model-value="field.state.value"
              :options="teamSelectOptions"
              @update:model-value="(v) => field.handleChange(String(v ?? ''))"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="city">
        <template #default="{ field }">
          <FormField :id="`${props.formId}-${field.name}`" v-slot="{ control }" :label="t('page.playground.table.field.city')" required :errors="fieldErrors(field)">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('fields.inputPlaceholder', { label: t('page.playground.table.field.city') })"
              @update:model-value="(v) => field.handleChange(String(v))"
              @blur="field.handleBlur"
            />
          </FormField>
        </template>
      </form.Field>
    </FormGrid>
  </FormSection>
</template>
