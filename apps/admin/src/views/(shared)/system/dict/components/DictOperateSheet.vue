<script setup lang="ts">
import type { DictFormActionCtx } from '../composables/useDictPage'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { isEnabled } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { isPresent } from '@panova/utils/value'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDictFormSchemas } from '../form/schema'
import { createDefaultDictForm, pickDictForm } from '../shared/dict-form'

// 字典类型新增和编辑共用的侧边表单，分基本信息和设置两段
defineOptions({ name: 'DictOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前字典类型的新增与编辑流程 */
  form: DictFormActionCtx
  /** 当前身份是否允许修改内置字典 */
  canManageBuiltin: boolean
}

const { t } = useI18n()

/** 字典类型创建与编辑的校验规则 */
const schemas = useDictFormSchemas()

/** 根据新增或编辑模式生成字典类型表单的初始值 */
function buildDefault() {
  return props.form.mode.value === 'edit' && props.form.row.value
    ? pickDictForm(props.form.row.value)
    : createDefaultDictForm()
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 字典类型资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.dictSchema),
  },
  onSubmit: ({ value }) => {
    props.form.handleSubmit(value)
  },
})

watch(
  () => [props.form.open.value, props.form.row.value, props.form.mode.value],
  ([open]) => {
    if (open) {
      form.reset(buildDefault())
    }
  },
)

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
    ? t('page.system.dict.editDict')
    : t('page.system.dict.createDict'),
)

/** 内置字典禁止修改受保护字段 */
const isBuiltinLocked = computed(() => isEnabled(form.state.values.builtin))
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
      <!-- 基本信息：名称、编码、描述（内置字典的编码不给改） -->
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
                  :disabled="isBuiltinLocked"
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

      <!-- 设置：排序、状态、是否内置（内置开关只有超管能看到） -->
      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field name="sort">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :model-value="field.state.value ?? ''"
                  @update:model-value="(v) => field.handleChange(isPresent(v) ? Number(v) : null)"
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

          <form.Field v-if="props.canManageBuiltin" name="builtin">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.builtin')">
                <StatusSwitch
                  v-bind="control"
                  :model-value="field.state.value"
                  :on-label="t('common.yes')"
                  :off-label="t('common.no')"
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
