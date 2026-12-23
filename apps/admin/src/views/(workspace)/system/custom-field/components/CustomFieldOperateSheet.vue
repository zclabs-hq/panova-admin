<script setup lang="ts">
import type { FormAction } from '@panova/framework/composables/table-page'
import type { SysCustomFieldDefResult } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { CustomFieldFormValues } from '../shared'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { CUSTOM_FIELD_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Switch } from '@panova/ui/components/ui/switch'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCustomFieldFormSchemas } from '../form/schema'
import {
  createDefaultCustomFieldForm,
  isCustomFieldType,
  pickCustomFieldForm,
} from '../shared'

interface Props {
  /** 自定义字段新增与编辑流程 */
  form: FormAction<SysCustomFieldDefResult, CustomFieldFormValues>
  /** 已注册业务实体下拉选项 */
  entityOptions: readonly SelectOption[]
  /** 业务实体是否接入字段级权限 */
  supportsFieldPermissionMap?: ReadonlyMap<string, boolean>
  /** 字段类型下拉选项 */
  fieldTypeOptions: readonly SelectOption[]
  /** 列表当前筛选的实体编码，新增时自动预填 */
  defaultEntityCode?: string
}

// 自定义字段新增与编辑抽屉表单
defineOptions({ name: 'CustomFieldOperateSheet' })

const props = withDefaults(defineProps<Props>(), {
  supportsFieldPermissionMap: () => new Map<string, boolean>(),
  defaultEntityCode: '',
})

const { t } = useI18n()

/** 判断是否具备角色字段授权权限，控制字段权限开关是否可切换 */
const authStore = useAuthStore()

/** 新增与编辑校验规则 */
const schemas = useCustomFieldFormSchemas(props.form.mode)

/**
 * 按当前模式生成表单初值
 *
 * @returns 表单初始值
 */
function buildDefault(): CustomFieldFormValues {
  if (props.form.mode.value === 'edit' && props.form.row.value) {
    return pickCustomFieldForm(props.form.row.value)
  }

  const fallbackEntity = props.defaultEntityCode || String(props.entityOptions[0]?.value ?? '')

  return createDefaultCustomFieldForm(fallbackEntity)
}

/** 表单字段关联与错误焦点定位的稳定 ID */
const formId = useId()

/** 自定义字段表单实例 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.customFieldSchema),
  },
  onSubmit: ({ value }) => {
    props.form.handleSubmit(value)
  },
})

/** 当前选中的字段类型，控制字典编码与静态选项条件渲染 */
const currentFieldType = form.useStore(state => state.values.fieldType)

/** 当前选中的业务实体编码 */
const currentEntityCode = form.useStore(state => state.values.entityCode)

/** 当前实体是否接入字段级权限 */
const supportsFieldPermission = computed(() =>
  props.supportsFieldPermissionMap.get(currentEntityCode.value) === true,
)

/** 当前身份是否具备调整字段权限开关所需的角色授权权限 */
const canToggleFieldPermission = computed(() => authStore.hasPerm('sys:role:field-rule:save'))

/** 是否为编辑模式 */
const isEdit = computed(() => props.form.mode.value === 'edit')

// 新增模式下切换到不支持字段权限的实体时，自动关闭开关
watch(supportsFieldPermission, (supported) => {
  if (!supported && !isEdit.value && form.state.values.permissionControlled) {
    form.setFieldValue('permissionControlled', false)
  }
})

// 每次打开抽屉重新初始化草稿，避免上一次操作残留
watch(() => props.form.open.value, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})

/** 抽屉打开状态代理 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v) {
      props.form.handleCloseSheet()
    }
  },
})

/** 抽屉标题 */
const title = computed(() =>
  isEdit.value
    ? t('page.system.customField.editTitle')
    : t('page.system.customField.createTitle'),
)

/** 设置区布尔开关字段配置 */
interface CustomFieldSwitchOption {
  /** 表单字段名 */
  name: 'required' | 'showInTable' | 'filterable'
  /** 开关显示标签 */
  label: string
}

/** 设置区内的三个布尔开关字段列表 */
const switchFields = computed<CustomFieldSwitchOption[]>(() => [
  {
    name: 'required',
    label: t('page.system.customField.required'),
  },
  {
    name: 'showInTable',
    label: t('page.system.customField.showInTable'),
  },
  {
    name: 'filterable',
    label: t('page.system.customField.filterable'),
  },
])

/**
 * 处理字段类型切换，非对应类型时清空字典编码与静态选项
 *
 * @param value 下拉回传的字段类型值
 * @param onChange TanStack 表单字段更新回调
 */
function handleFieldTypeChange(value: unknown, onChange: (next: CUSTOM_FIELD_TYPE) => void) {
  const next = isCustomFieldType(value)
    ? value
    : CUSTOM_FIELD_TYPE.TEXT

  onChange(next)
  if (next !== CUSTOM_FIELD_TYPE.DICT) {
    form.setFieldValue('dictCode', '')
  }
  if (next !== CUSTOM_FIELD_TYPE.SELECT) {
    form.setFieldValue('optionsText', '')
  }
}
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
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="entityCode">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.customField.entity')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.entityOptions"
                  :disabled="isEdit"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.customField.entity') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="fieldKey">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.customField.fieldKey')"
                :hint="t('page.system.customField.fieldKeyHint')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :disabled="isEdit"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.customField.fieldKey') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="label">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.customField.label')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.customField.label') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="fieldType">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.customField.fieldType')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.fieldTypeOptions"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.customField.fieldType') })"
                  @update:model-value="(v) => handleFieldTypeChange(v, field.handleChange)"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="currentFieldType === CUSTOM_FIELD_TYPE.DICT" name="dictCode">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.customField.dictCode')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.customField.dictCodePlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="currentFieldType === CUSTOM_FIELD_TYPE.SELECT" name="optionsText">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.customField.options')"
                :hint="t('page.system.customField.optionsHint')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.customField.optionsPlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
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
                  step="1"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-for="item in switchFields" :key="item.name" :name="item.name">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="item.label">
                <div class="row h-control gap-tight">
                  <Switch
                    v-bind="control"
                    :model-value="field.state.value"
                    @update:model-value="(v) => field.handleChange(Boolean(v))"
                  />
                  <span class="text-description-muted">{{ field.state.value ? t('common.yes') : t('common.no') }}</span>
                </div>
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="supportsFieldPermission" name="permissionControlled">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.customField.permissionControlled')"
                :hint="canToggleFieldPermission
                  ? t('page.system.customField.permissionControlledHint')
                  : t('page.system.customField.permissionControlledNoPerm')"
              >
                <div class="row h-control gap-tight">
                  <Switch
                    v-bind="control"
                    :model-value="field.state.value"
                    :disabled="!canToggleFieldPermission"
                    @update:model-value="(v) => field.handleChange(Boolean(v))"
                  />
                  <span class="text-description-muted">{{ field.state.value ? t('common.yes') : t('common.no') }}</span>
                </div>
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
