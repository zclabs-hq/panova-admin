<script setup lang="ts">
import type { MessageChannelDriverFieldResult } from '@panova/framework/service/api'
import type { UseMessageChannelPageReturn } from '../composables/useMessageChannelPage'
import { PlugZap } from '@lucide/vue'
import { DriverConfigFieldControl, FormField, FormGrid, FormSection, FormSheet, useDriverFormState } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { EMPTY_VALUE_PLACEHOLDER } from '@panova/utils/display'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMessageChannelFormSchemas } from '../form/schema'
import { collectVisibleDriverFieldKeys, createDefaultMessageChannelForm, pickMessageChannelForm } from '../shared'

// 渠道账号新增 / 编辑抽屉；配置项按所选驱动的字段描述渲染
defineOptions({ name: 'MessageChannelOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 渠道配置页面状态 */
  ctx: UseMessageChannelPageReturn
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 表单抽屉状态 */
const formAction = computed(() => props.ctx.page.form)

/** 是否编辑已有账号；编辑时编码和驱动不可修改 */
const editing = computed(() => formAction.value.mode.value === 'edit')

/** 表单校验规则 */
const schemas = useMessageChannelFormSchemas({
  drivers: () => props.ctx.drivers.value,
  row: () => (editing.value ? formAction.value.row.value : null),
  fieldLabel: (provider, field) => props.ctx.fieldLabel(provider, field),
})

/** 新增时使用默认值，编辑时加载已保存的配置 */
function buildDefault() {
  return editing.value && formAction.value.row.value
    ? pickMessageChannelForm(formAction.value.row.value, props.ctx.drivers.value)
    : createDefaultMessageChannelForm(props.ctx.drivers.value)
}

/** 表单容器 ID，同时作为字段 ID 的前缀，用于定位校验错误 */
const formId = useId()

/** 渠道账号表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.messageChannelSchema),
  },
  onSubmit: ({ value }) => {
    formAction.value.handleSubmit(value)
  },
})

watch(() => formAction.value.open.value, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})

/** 当前表单值，驱动切换随之变化 */
const values = form.useStore(state => state.values)

/** 共享驱动配置抽屉状态与密钥行为 */
const driverForm = useDriverFormState({
  open: () => formAction.value.open.value,
  onClose: () => formAction.value.handleCloseSheet(),
  editing: () => editing.value,
  drivers: () => props.ctx.drivers.value,
  provider: () => values.value.provider,
  config: () => values.value.config,
  clearedSecrets: () => values.value.clearedSecrets,
  savedSecretKeys: () => formAction.value.row.value?.secretKeys ?? [],
  fieldLabel: (provider, field) => props.ctx.fieldLabel(provider, field),
  setProvider: provider => form.setFieldValue('provider', provider),
  setConfig: config => form.setFieldValue('config', config),
  setConfigField: (key, value) => form.setFieldValue(`config.${key}`, value),
  setClearedSecrets: keys => form.setFieldValue('clearedSecrets', keys),
})

/** 当前配置下可见的驱动配置项，支持按投递模式动态分组显示 */
const visibleDriverFields = computed(() => {
  const visibleKeys = collectVisibleDriverFieldKeys(driverForm.driverFields.value, values.value.config)

  return driverForm.driverFields.value.filter(item => visibleKeys.has(item.key))
})

/** 所选驱动提供的渠道类型，账号类型由驱动决定 */
const channelTypeText = computed(() => (driverForm.driver.value
  ? channelDict.label(driverForm.driver.value.channelType)
  : EMPTY_VALUE_PLACEHOLDER))

/**
 * SELECT 配置项的下拉选项
 *
 * @param field 配置项
 * @returns 下拉选项
 */
function fieldOptions(field: MessageChannelDriverFieldResult) {
  return field.options.map(option => ({
    label: props.ctx.fieldOptionLabel(values.value.provider, field, option),
    value: option,
  }))
}

/** 用当前表单配置测试连接，不保存 */
function handleTest() {
  void props.ctx.test.run(values.value)
}

/** 按模式选择标题 */
const title = computed(() => (editing.value
  ? t('page.system.messageChannel.editTitle')
  : t('page.system.messageChannel.createTitle')))
</script>

<template>
  <FormSheet
    v-model:open="driverForm.sheetOpen.value"
    :content-id="formId"
    :title="title"
    :description="editing ? t('page.system.messageChannel.editHint') : ''"
    :loading="formAction.submitting.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.name')" required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="code">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageChannel.code')" required
                :hint="editing ? '' : t('page.system.messageChannel.codeHint')" :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :disabled="editing"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageChannel.code') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="provider">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageChannel.provider')" required
                :hint="t('page.system.messageChannel.channelTypeHint', { channel: channelTypeText })"
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.ctx.providerOptions.value"
                  :loading="props.ctx.driversLoading.value"
                  :disabled="editing"
                  class="w-full"
                  @update:model-value="(v) => driverForm.handleProviderChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="rateLimit">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageChannel.rateLimit')"
                :hint="t('page.system.messageChannel.rateLimitHint')" :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  inputmode="numeric"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.messageChannel.unlimited')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="remark">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" class="md:col-span-2" :label="t('fields.remark')" :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.remark') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection v-if="visibleDriverFields.length > 0" :title="t('page.system.messageChannel.connection')">
        <FormGrid>
          <form.Field v-for="item in visibleDriverFields" :key="`${values.provider}-${item.key}`" :name="`config.${item.key}`">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-config-${item.key}`" v-slot="{ control }"
                :label="props.ctx.fieldLabel(values.provider, item)"
                :required="item.required && !driverForm.keepsSecret(item)"
                :errors="fieldErrors(field)"
              >
                <DriverConfigFieldControl
                  :control="control"
                  :type="item.type"
                  :secret="item.secret"
                  :required="item.required"
                  :model-value="field.state.value ?? ''"
                  :placeholder="driverForm.fieldPlaceholder(item)"
                  :options="item.type === 'SELECT' ? fieldOptions(item) : undefined"
                  :can-clear-secret="driverForm.canClearSecret(item)"
                  :cleared="values.clearedSecrets.includes(item.key)"
                  @update:model-value="field.handleChange"
                  @blur="field.handleBlur"
                  @update:cleared="(v) => driverForm.handleClearSecret(item.key, v)"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>

    <template #footer-before>
      <LoadingButton
        v-if="authStore.hasPerm('sys:message-channel:test')"
        variant="outline" size="sm"
        :loading="props.ctx.test.loading.value"
        :disabled="values.provider === ''"
        @click="handleTest"
      >
        <template #icon>
          <PlugZap aria-hidden="true" />
        </template>
        {{ t('page.system.messageChannel.test') }}
      </LoadingButton>
    </template>
  </FormSheet>
</template>
