<script setup lang="ts">
import type { FormAction } from '@panova/framework/composables/table-page'
import type { SysPositionResult } from '@panova/framework/service/api'
import type { PositionFormValues } from '../shared'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePositionFormSchemas } from '../form/schema'
import {
  createDefaultPositionForm,
  pickPositionForm,
} from '../shared'

// 岗位新增/编辑表单侧边抽屉
defineOptions({ name: 'PositionOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 岗位创建、编辑状态及提交入口 */
  form: FormAction<SysPositionResult, PositionFormValues>
}

const { t } = useI18n()

/** 岗位表单的创建与更新校验规则 */
const schemas = usePositionFormSchemas()

/** 根据新增或编辑模式生成岗位表单的初始值 */
function buildDefault() {
  return props.form.mode.value === 'edit' && props.form.row.value
    ? pickPositionForm(props.form.row.value)
    : createDefaultPositionForm()
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 岗位资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.positionSchema),
  },
  onSubmit: ({ value }) => {
    props.form.handleSubmit(value)
  },
})

watch(() => props.form.open.value, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})

/** 抽屉关闭时结束当前编辑 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v) {
      props.form.handleCloseSheet()
    }
  },
})

/** 按模式选择新增或编辑标题 */
const title = computed(() =>
  props.form.mode.value === 'edit'
    ? t('page.system.position.editTitle')
    : t('page.system.position.createTitle'),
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
      <!-- 基本信息：名称、编码（编辑时锁定）、简称、描述 -->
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
                  :disabled="props.form.mode.value === 'edit'"
                  @update:model-value="(v) => field.handleChange(String(v))"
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
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="description">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.description')">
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
                <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
