<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { DictItemsCtx } from '../composables/useDictPage'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { DICT_EXTRA_KEYS, stringifyDictExtraEntries } from '@panova/framework/lib/dict'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDictFormSchemas } from '../form/schema'
import {
  createDefaultDictItemForm,
  createDictExtraEntries,
  pickDictItemForm,
} from '../shared/dict-item-form'
import DictItemExtraInput from './DictItemExtraInput.vue'

// 字典项新增和编辑共用的侧边表单，分基本信息、扩展信息和设置三段
defineOptions({ name: 'DictItemOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 当前字典项的编辑抽屉与提交状态 */
  ctx: DictItemsCtx
  /** 当前身份是否允许修改内置字典项 */
  canManageBuiltin: boolean
}

const { t } = useI18n()

/** 字典项创建与编辑的校验规则 */
const schemas = useDictFormSchemas()

/** 扩展 key 由 DICT_EXTRA_KEYS 固定，读取规则由 lib/dict 定义，文案使用 i18n */
const extraKeyOptions = computed<SelectOption[]>(() =>
  DICT_EXTRA_KEYS.map(key => ({
    value: key,
    label: t(`page.system.dict.extraField.${key}`),
  })),
)

/** 字典项表单抽屉流程 */
const formAction = props.ctx.form

/** 扩展键值编辑草稿 */
const extraEntries = ref(createDictExtraEntries())

/** 构造新增或编辑模式下的表单初始值 */
function buildDefault() {
  return formAction.mode.value === 'edit' && formAction.row.value
    ? pickDictItemForm(formAction.row.value)
    : createDefaultDictItemForm()
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 字典项资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.dictEntrySchema),
  },
  onSubmit: ({ value }) => {
    formAction.handleSubmit({
      ...value,
      extra: stringifyDictExtraEntries(extraEntries.value),
    })
  },
})

/** 重置基础表单和 extra 键值条目，每次打开都回显最新数据 */
function resetForm() {
  form.reset(buildDefault())
  extraEntries.value = createDictExtraEntries(formAction.mode.value === 'edit'
    ? formAction.row.value
    : null)
}

watch(
  () => [
    formAction.open.value,
    formAction.row.value,
    formAction.mode.value,
    props.ctx.dictId.value,
  ],
  ([open]) => {
    if (open) {
      resetForm()
    }
  },
)

/** 抽屉关闭时结束当前编辑 */
const open = computed({
  get: () => formAction.open.value,
  set: (v) => {
    if (!v) {
      formAction.handleCloseSheet()
    }
  },
})

/** 按模式选择新增或编辑标题 */
const title = computed(() =>
  formAction.mode.value === 'edit'
    ? t('page.system.dict.editEntry')
    : t('page.system.dict.createEntry'),
)
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="formAction.submitting.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：标签、值和描述 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="label">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.label')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.label') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="value">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.value')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.value') })"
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
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 扩展信息：扩展键值 -->
      <FormSection :title="t('form.section.extra')">
        <FormField :label="t('page.system.dict.extra')">
          <DictItemExtraInput
            v-model="extraEntries"
            :options="extraKeyOptions"
          />
        </FormField>
      </FormSection>

      <!-- 设置：排序、状态、是否内置（内置项只有超管能设） -->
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
