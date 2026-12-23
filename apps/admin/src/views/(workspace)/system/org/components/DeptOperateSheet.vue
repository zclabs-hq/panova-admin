<script setup lang="ts">
import type { OrgDeptPageCtx } from '../composables/useOrgPage'
import type { DeptFormValues } from '../shared/dept-form'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOrgFormSchemas } from '../form/schema'
import { createDefaultDeptForm, pickDeptForm } from '../shared/dept-form'

// 部门新增/编辑表单侧边抽屉
defineOptions({ name: 'DeptOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前组织及部门创建、编辑状态 */
  ctx: OrgDeptPageCtx
}

const { t } = useI18n()

/** 部门表单的创建与更新校验规则 */
const schemas = useOrgFormSchemas()

/** 弹层开关、提交、模式、关闭与父部门状态 */
const { open, submitting, mode, row, parent, handleCloseSheet } = props.ctx.form

/** 切换启用状态前正在查询需要一并处理的下级 */
const { checking } = props.ctx.cascadeStatus

/** 新部门所属的当前组织 */
const selectedOrg = props.ctx.selectedOrg

/** 根据编辑模式和父部门选择标题 */
const title = computed(() => {
  if (mode.value === 'edit') {
    return t('page.system.org.editDeptTitle')
  }
  if (parent.value) {
    return t('page.system.org.createDeptChildTitle', { name: parent.value.name })
  }
  return t('page.system.org.createDeptTitle')
})

/** 根据新增或编辑模式生成部门表单的初始值 */
function buildDefault(): DeptFormValues {
  if (mode.value === 'edit' && row.value) {
    return pickDeptForm(row.value)
  }
  return createDefaultDeptForm(selectedOrg.value?.id ?? '', parent.value)
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 部门资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.deptSchema),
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
    :loading="submitting || checking"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <FormField v-if="parent" class="md:col-span-2" :label="t('page.system.org.parentDept')">
            <div class="row h-control rounded-md surface-muted px-base text-sm">
              {{ parent.name }}
            </div>
          </FormField>

          <form.Field name="name">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.departmentName')" required :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.departmentName') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="code">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.departmentCode')" required :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.departmentCode') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                  @blur="field.handleBlur"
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
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(Number(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
