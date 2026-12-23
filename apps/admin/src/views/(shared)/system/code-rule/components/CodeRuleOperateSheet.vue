<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UseCodeRulePageReturn } from '../composables/useCodeRulePage'
import type { CodeRuleFormValues } from '../shared/rule-form'
import { ConfirmDialog, FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { CODE_DATE_SOURCE, CODE_OVERFLOW_POLICY, CODE_RESET_CYCLE, DICT_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { isEnumValue, toNullableNumber } from '@panova/utils/value'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCodeRuleFormSchema } from '../form/schema'
import { createDefaultRuleForm, isCounterKeyChanged, pickRuleForm } from '../shared/rule-form'
import CodeRulePreviewSection from './CodeRulePreviewSection.vue'
import CodeRuleSegmentList from './CodeRuleSegmentList.vue'
import CodeRuleVariableList from './CodeRuleVariableList.vue'

// 编码规则新增和编辑抽屉，分基本信息、编号组成、预览和计数设置四段；租户新增时先选平台规则
defineOptions({ name: 'CodeRuleOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 编码规则页状态 */
  ctx: UseCodeRulePageReturn
}

const { t } = useI18n()

/** 新增与编辑流程 */
const formAction = props.ctx.form

/** 规则表单校验规则 */
const schema = useCodeRuleFormSchema()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 修改计数键前的确认弹层 */
const { state: confirmOpen, setTrue: showConfirm, setFalse: hideConfirm, setValue: setConfirmOpen } = useBoolean()

/** 根据新增或编辑模式生成表单初始值 */
function buildDefault(): CodeRuleFormValues {
  return formAction.mode.value === 'edit' && formAction.row.value
    ? pickRuleForm(formAction.row.value)
    : createDefaultRuleForm()
}

/**
 * 校验通过后提交，编辑时修改了计数键先确认
 *
 * @param value 表单值
 */
function handleValid(value: CodeRuleFormValues) {
  if (formAction.mode.value === 'edit' && formAction.row.value && isCounterKeyChanged(formAction.row.value, value.config)) {
    showConfirm()
    return
  }
  void formAction.handleSubmit(value)
}

/** 编码规则资料提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmit: ({ value }) => handleValid(value),
})

/** 表单当前值，用于联动显示 */
const values = form.useStore(state => state.values)

// 打开抽屉时重置表单和上一次预览
watch(
  () => [formAction.open.value, formAction.row.value, formAction.mode.value],
  ([open]) => {
    if (open) {
      form.reset(buildDefault())
      props.ctx.preview.reset()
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
const title = computed(() => formAction.mode.value === 'edit'
  ? t('page.system.codeRule.editTitle')
  : t('page.system.codeRule.createTitle'))

/** 租户新增需先选平台规则 */
const tenantCreate = computed(() => props.ctx.tenantRule.value && formAction.mode.value === 'create')

/** 平台规则可改定义，租户规则只能改配置 */
const definitionEditable = computed(() => !props.ctx.tenantRule.value)

/** 租户新增选定平台规则前不展示后续配置 */
const configVisible = computed(() => !tenantCreate.value || values.value.ruleCode.length > 0)

/** 是否按周重置，决定可选的日期格式 */
const weekly = computed(() => values.value.config.resetCycle === CODE_RESET_CYCLE.WEEK)

/** 候选平台规则下拉项，左侧名称，右侧编码 */
const sourceOptions = computed<SelectOption<string>[]>(() => props.ctx.lookups.sourceCandidates.value.map(rule => ({
  label: rule.displayName,
  hint: rule.ruleCode,
  value: rule.ruleCode,
  searchText: `${rule.displayName} ${rule.ruleName} ${rule.ruleCode}`,
})))

/** 变量下拉项，内置变量在前，业务变量取表单里已填编码的行 */
const variableOptions = computed<SelectOption<string>[]>(() => [
  ...props.ctx.lookups.builtInVariables.value.map(variable => ({ code: variable.code, label: variable.displayName })),
  ...values.value.variables.filter(variable => variable.code.trim().length > 0).map(variable => ({
    code: variable.code.trim(),
    label: variable.name.trim() || variable.code.trim(),
  })),
].map(variable => ({
  value: variable.code,
  label: variable.label,
  hint: variable.code,
  searchText: `${variable.label} ${variable.code}`,
})))

/** 重置周期下拉项 */
const cycleOptions = useDict(DICT_TYPE.CODE_RESET_CYCLE).options

/** 日期来源下拉项 */
const dateSourceOptions = useDict(DICT_TYPE.CODE_DATE_SOURCE).options

/** 溢出策略下拉项 */
const overflowOptions = useDict(DICT_TYPE.CODE_OVERFLOW_POLICY).options

/**
 * 选中平台规则，复制其定义和配置到表单，新规则默认启用
 *
 * @param ruleCode 平台规则编码
 */
function handleSourceChange(ruleCode: string) {
  const source = props.ctx.lookups.sourceCandidates.value.find(rule => rule.ruleCode === ruleCode)

  if (source) {
    form.reset(pickRuleForm(source))
  }
}

/** 用当前表单值生成预览，租户规则不带最大长度和业务变量 */
function handlePreview() {
  const { ruleCode, config, maxLength, variables } = form.state.values

  void props.ctx.preview.run({
    ruleCode: ruleCode.trim(),
    config,
    ...(props.ctx.tenantRule.value
      ? {}
      : { maxLength, variables }),
  })
}

/**
 * 更新业务变量，删掉的变量同时移出计数维度
 *
 * @param variables 修改后的业务变量
 */
function handleVariablesChange(variables: CodeRuleFormValues['variables']) {
  const validCodes = new Set([
    ...props.ctx.lookups.builtInVariables.value.map(variable => variable.code),
    ...variables.map(variable => variable.code.trim()),
  ])

  form.setFieldValue('variables', variables)
  form.setFieldValue('config.sequenceDimensions', form.state.values.config.sequenceDimensions.filter(code => validCodes.has(code)))
}

/** 确认修改计数键后提交当前表单值 */
function handleConfirmCounter() {
  hideConfirm()
  void formAction.handleSubmit(form.state.values)
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :description="t('page.system.codeRule.sheetDescription')"
    width="lg"
    :loading="formAction.submitting.value"
    :ok-disabled="!configVisible"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('page.system.codeRule.section.definition')">
        <FormGrid>
          <form.Field v-if="tenantCreate" name="ruleCode">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.codeRule.form.sourceRule')"
                required
                :hint="t('page.system.codeRule.form.sourceHint')"
                :errors="fieldErrors(field)"
                class="md:col-span-2"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="sourceOptions"
                  :loading="props.ctx.lookups.sourceLoading.value"
                  search-mode="local"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.codeRule.form.sourceRule') })"
                  @update:model-value="(v) => handleSourceChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>

          <template v-if="configVisible">
            <form.Field name="ruleName">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  :label="t('page.system.codeRule.form.ruleName')"
                  :required="definitionEditable"
                  :errors="fieldErrors(field)"
                  :class="tenantCreate ? 'md:col-span-2' : undefined"
                >
                  <TextInput
                    v-bind="control"
                    :model-value="field.state.value"
                    :disabled="!definitionEditable"
                    :placeholder="t('fields.inputPlaceholder', { label: t('page.system.codeRule.form.ruleName') })"
                    @update:model-value="(v) => field.handleChange(String(v))"
                    @blur="field.handleBlur"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field v-if="!tenantCreate" name="ruleCode">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  :label="t('page.system.codeRule.form.ruleCode')"
                  :required="formAction.mode.value === 'create'"
                  :hint="formAction.mode.value === 'create' ? t('page.system.codeRule.form.ruleCodeHint') : undefined"
                  :errors="fieldErrors(field)"
                >
                  <TextInput
                    v-bind="control"
                    :model-value="field.state.value"
                    :disabled="formAction.mode.value === 'edit'"
                    :placeholder="t('fields.inputPlaceholder', { label: t('page.system.codeRule.form.ruleCode') })"
                    @update:model-value="(v) => field.handleChange(String(v))"
                    @blur="field.handleBlur"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="maxLength">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  :label="t('page.system.codeRule.form.maxLength')"
                  :required="definitionEditable"
                  :hint="definitionEditable ? t('page.system.codeRule.form.maxLengthHint') : undefined"
                  :errors="fieldErrors(field)"
                >
                  <TextInput
                    v-bind="control"
                    type="number"
                    class="w-28"
                    :clearable="false"
                    :min="1"
                    :max="255"
                    :model-value="field.state.value"
                    :disabled="!definitionEditable"
                    @update:model-value="(v) => field.handleChange(toNullableNumber(v) ?? 0)"
                    @blur="field.handleBlur"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="config.status">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                  <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
                </FormField>
              </template>
            </form.Field>
          </template>
        </FormGrid>

        <form.Field v-if="configVisible" name="variables">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" :errors="fieldErrors(field)">
              <CodeRuleVariableList
                :variables="field.state.value"
                :readonly="!definitionEditable"
                @change="handleVariablesChange"
              />
            </FormField>
          </template>
        </form.Field>
      </FormSection>

      <template v-if="configVisible">
        <FormSection :title="t('page.system.codeRule.section.segments')">
          <form.Field name="config.segments">
            <template #default="{ field }">
              <CodeRuleSegmentList
                :segments="field.state.value"
                :date-formats="props.ctx.lookups.dateFormats.value"
                :variable-options="variableOptions"
                :weekly="weekly"
                @change="(v) => field.handleChange(v)"
              />
            </template>
          </form.Field>
        </FormSection>

        <CodeRulePreviewSection
          :result="props.ctx.preview.result.value"
          :pending="props.ctx.preview.pending.value"
          :disabled="values.ruleCode.trim().length === 0"
          @preview="handlePreview"
        />

        <FormSection :title="t('page.system.codeRule.section.config')">
          <FormGrid>
            <form.Field name="config.resetCycle">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.codeRule.form.resetCycle')">
                  <OptionSelect
                    v-bind="control"
                    :model-value="field.state.value"
                    :options="cycleOptions"
                    search-mode="none"
                    @update:model-value="(v) => isEnumValue(CODE_RESET_CYCLE, v) && field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="config.dateSource">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.codeRule.form.dateSource')">
                  <OptionSelect
                    v-bind="control"
                    :model-value="field.state.value"
                    :options="dateSourceOptions"
                    search-mode="none"
                    @update:model-value="(v) => isEnumValue(CODE_DATE_SOURCE, v) && field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="config.overflowPolicy">
              <template #default="{ field }">
                <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.codeRule.form.overflowPolicy')">
                  <OptionSelect
                    v-bind="control"
                    :model-value="field.state.value"
                    :options="overflowOptions"
                    search-mode="none"
                    @update:model-value="(v) => isEnumValue(CODE_OVERFLOW_POLICY, v) && field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="config.sequenceDimensions">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  :label="t('page.system.codeRule.form.dimensions')"
                  :hint="t('page.system.codeRule.form.dimensionsHint')"
                >
                  <OptionSelect
                    v-bind="control"
                    multiple
                    :model-value="field.state.value"
                    :options="variableOptions"
                    clearable
                    :placeholder="t('page.system.codeRule.form.dimensionsNone')"
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>
          </FormGrid>
        </FormSection>
      </template>
    </div>

    <ConfirmDialog
      :open="confirmOpen"
      :title="t('page.system.codeRule.counterChangeTitle')"
      :message="t('page.system.codeRule.counterChangeConfirm')"
      :destructive="false"
      @update:open="setConfirmOpen"
      @confirm="handleConfirmCounter"
    />
  </FormSheet>
</template>
