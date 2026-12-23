<script setup lang="ts">
import type { RoleFormActionCtx } from '../composables/useRolePage'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { isEnabled } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoleFormSchemas } from '../form/schema'
import { createDefaultRoleForm, pickRoleForm } from '../shared/role-form'

// 角色新增和编辑共用的侧边表单
defineOptions({ name: 'RoleOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 新增、编辑和提交角色的上下文 */
  form: RoleFormActionCtx
}

const { t } = useI18n()

/** 角色表单的动态校验规则 */
const schemas = useRoleFormSchemas()

/** 根据新增或编辑模式生成角色表单的初始值 */
function buildDefault() {
  return props.form.mode.value === 'edit' && props.form.row.value
    ? pickRoleForm(props.form.row.value)
    : createDefaultRoleForm()
}

/** 表单字段与错误焦点共用的稳定 ID */
const formId = useId()

/** 角色草稿、校验和提交操作 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.roleSchema),
  },
  onSubmit: ({ value }) => props.form.handleSubmit(value),
})

watch(() => props.form.open.value, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})

/** 关闭弹层时通知编辑流程清理状态 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v) {
      props.form.handleCloseSheet()
    }
  },
})

/** 根据新增或编辑模式切换标题 */
const title = computed(() =>
  props.form.mode.value === 'edit'
    ? t('page.system.role.editTitle')
    : t('page.system.role.createTitle'),
)

/** 内置角色编辑时限制不可改字段 */
const isBuiltinEdit = computed(() =>
  props.form.mode.value === 'edit' && isEnabled(props.form.row.value?.builtin),
)
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="props.form.submitting.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：名称、编码、描述（内置角色编码不可改） -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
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
                  @update:model-value="(v) => field.handleChange(String(v))"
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
                  :disabled="isBuiltinEdit"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="description">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('fields.description')"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.description') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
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
                  @update:model-value="(v) => field.handleChange(Number(v))"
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
    </div>
  </FormSheet>
</template>
