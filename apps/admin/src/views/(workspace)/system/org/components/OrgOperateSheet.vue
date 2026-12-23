<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { OrgOperateCtx } from '../composables/useOrgPage'
import type { OrgFormValues } from '../shared/org-form'
import { FormDatePicker, FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { toDisplayText } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOrgFormSchemas } from '../form/schema'
import {
  createDefaultOrgForm,
  getAllowedOrgTypes,
  pickOrgForm,
} from '../shared/org-form'

// 组织新增/编辑表单侧边抽屉
defineOptions({ name: 'OrgOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 组织创建与编辑所需的状态和提交操作 */
  ctx: OrgOperateCtx
}

const { t } = useI18n()

/** 组织表单的创建与更新校验规则 */
const schemas = useOrgFormSchemas()

/** 组织类型文案取自字典 org_type，允许的类型值仍由层级规则 getAllowedOrgTypes 决定 */
const orgTypeDict = useDict(DICT_TYPE.ORG_TYPE)

/** 弹层开关、提交、模式、关闭与父组织状态 */
const { open, submitting, mode, row, parent, handleCloseSheet } = props.ctx.form

/** 切换启用状态前正在查询需要一并处理的下级 */
const { checking } = props.ctx.cascadeStatus

/** 按当前层级限制可选组织类型 */
const allowedOrgTypeOptions = computed<SelectOption[]>(() => {
  const allowedTypes = getAllowedOrgTypes(
    mode.value === 'edit'
      ? row.value
      : null,
    parent.value,
  )

  return allowedTypes.map(type => ({
    label: orgTypeDict.label(type),
    value: type,
  }))
})

/** 根据编辑模式和父组织选择标题 */
const title = computed(() => {
  if (mode.value === 'edit') {
    return t('page.system.org.editTitle')
  }
  if (parent.value) {
    return t('page.system.org.createChildTitle', { name: parent.value.name })
  }
  return t('page.system.org.createTitle')
})

/** 根据新增或编辑模式生成组织表单的初始值 */
function buildDefault(): OrgFormValues {
  if (mode.value === 'edit' && row.value) {
    return pickOrgForm(row.value)
  }
  return createDefaultOrgForm(parent.value)
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 组织资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.orgSchema),
  },
  onSubmit: ({ value }) => props.ctx.cascadeStatus.handleSubmit(value),
})

watch(open, (isOpen) => {
  if (isOpen) {
    form.reset(buildDefault())
  }
})

/** 抽屉关闭时同步结束当前编辑 */
const openModel = computed({
  get: () => open.value,
  set: (v) => {
    if (!v) {
      handleCloseSheet()
    }
  },
})
</script>

<template>
  <FormSheet
    v-model:open="openModel"
    :content-id="formId"
    :title="title"
    width="lg"
    :loading="submitting || checking"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <FormField v-if="parent" class="md:col-span-2" :label="t('page.system.org.parentId')">
            <div class="row h-control rounded-md surface-muted px-base text-sm">
              <span class="min-w-0 truncate" :title="parent.name">{{ parent.name }}</span>
            </div>
          </FormField>

          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.name')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="code">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.code')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.code') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="abbr">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.abbr')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.abbr') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="orgType">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.orgType')" required>
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="allowedOrgTypeOptions"
                  search-mode="none"
                  disabled
                  class="w-full"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="description">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" class="md:col-span-2" :label="t('fields.description')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.description') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('form.section.contact')">
        <FormGrid>
          <form.Field name="legalPerson">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.legalPerson')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="phone">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.phone')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="email">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.email')">
                <TextInput
                  v-bind="control"
                  type="email"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="address">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.address')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('form.section.business')">
        <FormGrid>
          <form.Field name="taxCode">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.taxCode')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="businessLicenseNo">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.businessLicenseNo')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="establishedDate">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.establishedDate')">
                <FormDatePicker
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.org.establishedDate') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="website">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.org.website')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field name="sort">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :clearable="false"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(Number(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 审计信息：只有编辑已有组织时才显示创建/更新记录 -->
      <FormSection v-if="row" :title="t('form.section.audit')">
        <FormGrid class="rounded-md surface-muted p-base">
          <FormField :label="t('common.createdAt')">
            <p class="text-sm text-foreground">
              {{ toDisplayText(formatDisplayDateTime(row.createdAt)) }}
            </p>
          </FormField>
          <FormField :label="t('fields.createdBy')">
            <p class="text-sm text-foreground">
              {{ toDisplayText(isPresent(row.createdByName) ? row.createdByName : row.createdBy) }}
            </p>
          </FormField>
          <FormField :label="t('common.updatedAt')">
            <p class="text-sm text-foreground">
              {{ toDisplayText(formatDisplayDateTime(row.updatedAt)) }}
            </p>
          </FormField>
          <FormField :label="t('fields.updatedBy')">
            <p class="text-sm text-foreground">
              {{ toDisplayText(isPresent(row.updatedByName) ? row.updatedByName : row.updatedBy) }}
            </p>
          </FormField>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
