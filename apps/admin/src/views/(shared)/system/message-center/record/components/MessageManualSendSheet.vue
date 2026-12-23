<script setup lang="ts">
import type { UseMessageManualSendReturn } from '../composables/useMessageManualSend'
import type { ManualSmsParam } from '../shared/manual-form'
import { Plus, X } from '@lucide/vue'
import { LoadingState } from '@panova/framework/components/feedback'
import { FormDateTimePicker, FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { MESSAGE_SEND_EXTERNAL_PERMISSION } from '@panova/framework/constants'
import { COMMON_STATUS, DICT_TYPE, MESSAGE_CHANNEL, RECEIVER_RULE_TYPE, SMS_PROVIDER_FIELD_MAX } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { ReceiverRuleList } from '@panova/framework/mechanisms/receiver-rule'
import { useAuthStore } from '@panova/framework/stores/auth'
import { RichTextEditor } from '@panova/rich-text'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { createInstanceKeyMap } from '@panova/utils/object'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { MessageChannelCheckboxes, toSceneRuleCandidates } from '../../scene'
import { useMessageManualSendSchema } from '../form/schema'
import { emptyManualForm, MANUAL_SMS_PARAMS_MAX, MANUAL_TITLE_MAX } from '../shared/manual-form'

// 手动发送抽屉：标题、正文、渠道、接收范围和发送时间；范围只随本次消息保存，不改公共场景
defineOptions({ name: 'MessageManualSendSheet' })

const props = defineProps<Props>()

interface Props {
  /** 手动发送状态 */
  manual: UseMessageManualSendReturn
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/** 外部地址权限 */
const authStore = useAuthStore()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 手动发送表单校验规则 */
const schema = useMessageManualSendSchema()

/** 手动发送表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: emptyManualForm(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmit: ({ value }) => props.manual.handleSubmit(value),
})

/** 场景停用时不能发送 */
const sceneDisabled = computed(() => props.manual.scene.value?.effectiveStatus === COMMON_STATUS.DISABLED)

/** 没有外部地址权限时不提供固定外部地址 */
const excludeTypes = computed(() => authStore.hasPerm(MESSAGE_SEND_EXTERNAL_PERMISSION)
  ? []
  : [RECEIVER_RULE_TYPE.EXTERNAL])

/** 场景提供的规则候选，外部渠道只取本次可用的渠道 */
const ruleCandidates = computed(() => props.manual.scene.value
  ? toSceneRuleCandidates(props.manual.scene.value, channelDict.label, props.manual.channels.value)
  : undefined)

// 打开抽屉、场景返回后重置表单，默认勾选站内信；关闭期间保留内容供动画使用
watch([
  () => props.manual.open.value,
  () => props.manual.scene.value,
], ([opened]) => {
  if (opened) {
    form.reset(emptyManualForm(props.manual.channels.value, props.manual.recommendedSmsAccount.value))
  }
}, { immediate: true })

/** 抽屉关闭时结束本次编辑 */
const open = computed({
  get: () => props.manual.open.value,
  set: (v) => {
    if (!v) {
      props.manual.handleCloseSheet()
    }
  },
})

/** 当前表单值，用于判断是否显示短信配置 */
const values = form.useStore(state => state.values)

/** 选择了短信渠道时才填写短信配置 */
const smsSelected = computed(() => values.value.channels.includes(MESSAGE_CHANNEL.SMS))

// 短信账号读取较晚时补上推荐账号，不覆盖已选择的账号
watch(() => props.manual.recommendedSmsAccount.value, (code) => {
  if (code && values.value.smsChannelCode === '') {
    form.setFieldValue('smsChannelCode', code)
  }
})

/** 为短信模板参数行保留稳定渲染键 */
const { keyOf: paramKey, carryKey: carryParamKey } = createInstanceKeyMap<ManualSmsParam>()

/**
 * 修改一行模板参数
 *
 * @param params 当前参数
 * @param index 行号
 * @param patch 修改的字段
 * @returns 新的参数列表
 */
function updateParam(params: ManualSmsParam[], index: number, patch: Partial<ManualSmsParam>) {
  return params.map((param, i) => (i === index
    ? carryParamKey(param, {
        ...param,
        ...patch,
      })
    : param))
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="t('page.system.messageRecord.manual.title')"
    width="lg"
    :loading="props.manual.submitting.value"
    :ok-text="t('page.system.messageRecord.manual.submit')"
    :ok-disabled="props.manual.scene.value == null || sceneDisabled"
    @submit="form.handleSubmit()"
  >
    <LoadingState v-if="props.manual.scene.value == null" kind="form" :rows="4" />
    <div v-else class="col gap-loose">
      <NoticeBar v-if="sceneDisabled" as="p" tone="warning" variant="bordered">
        {{ t('page.system.messageRecord.manual.sceneDisabled') }}
      </NoticeBar>

      <FormSection :title="t('page.system.messageRecord.manual.section.content')">
        <FormGrid>
          <form.Field name="title">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.messageRecord.manual.field.title')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :maxlength="MANUAL_TITLE_MAX"
                  :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageRecord.manual.field.title') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="content">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.messageRecord.manual.field.content')"
                required
                :errors="fieldErrors(field)"
              >
                <RichTextEditor
                  :model-value="field.state.value"
                  :control="control"
                  @update:model-value="(v) => field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('page.system.messageRecord.manual.section.delivery')">
        <div class="col gap-base">
          <FormGrid>
            <form.Field name="channels">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  :label="t('page.system.messageRecord.manual.field.channels')"
                  required
                  :errors="fieldErrors(field)"
                >
                  <MessageChannelCheckboxes
                    :model-value="field.state.value"
                    :available="props.manual.channels.value"
                    :unavailable-hint="t('page.system.messageRecord.manual.field.channelsHint')"
                    @update:model-value="field.handleChange"
                  />
                </FormField>
              </template>
            </form.Field>

            <form.Field name="sendAt">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`"
                  v-slot="{ control }"
                  :label="t('page.system.messageRecord.manual.field.sendAt')"
                  :errors="fieldErrors(field)"
                >
                  <FormDateTimePicker
                    v-bind="control"
                    clearable
                    :model-value="field.state.value"
                    :placeholder="t('page.system.messageRecord.manual.field.sendNow')"
                    @update:model-value="(v) => field.handleChange(v)"
                  />
                </FormField>
              </template>
            </form.Field>
          </FormGrid>

          <div v-if="smsSelected" class="col gap-base rounded-md border p-base">
            <p class="text-caption-muted">
              {{ t('page.system.messageRecord.manual.sms.hint') }}
            </p>
            <form.Field name="smsChannelCode">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageTemplate.form.smsAccount')"
                  required :errors="fieldErrors(field)"
                >
                  <OptionSelect
                    v-bind="control"
                    class="max-w-80"
                    :model-value="field.state.value"
                    :options="props.manual.smsAccountOptions.value"
                    :loading="props.manual.optionsLoading.value"
                    @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                  />
                </FormField>
              </template>
            </form.Field>
            <FormGrid>
              <form.Field name="smsTemplateCode">
                <template #default="{ field }">
                  <FormField
                    :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageTemplate.field.providerTemplateCode')"
                    required :errors="fieldErrors(field)"
                  >
                    <TextInput
                      v-bind="control"
                      :model-value="field.state.value"
                      :maxlength="SMS_PROVIDER_FIELD_MAX"
                      :placeholder="t('fields.examplePlaceholder', { example: 'SMS_123456789' })"
                      @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                      @blur="field.handleBlur"
                    />
                  </FormField>
                </template>
              </form.Field>
              <form.Field name="smsSignName">
                <template #default="{ field }">
                  <FormField
                    :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.messageTemplate.field.signName')"
                    required :errors="fieldErrors(field)"
                  >
                    <TextInput
                      v-bind="control"
                      :model-value="field.state.value"
                      :maxlength="SMS_PROVIDER_FIELD_MAX"
                      :placeholder="t('fields.inputPlaceholder', { label: t('page.system.messageTemplate.field.signName') })"
                      @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                      @blur="field.handleBlur"
                    />
                  </FormField>
                </template>
              </form.Field>
            </FormGrid>
            <form.Field name="smsParams">
              <template #default="{ field }">
                <FormField
                  :id="`${formId}-${field.name}`" :label="t('page.system.messageRecord.manual.sms.params')"
                  :hint="t('page.system.messageRecord.manual.sms.paramsHint')" :errors="fieldErrors(field)"
                >
                  <div class="col gap-tight">
                    <div v-for="(param, index) in field.state.value" :key="paramKey(param)" class="row gap-tight">
                      <TextInput
                        class="w-40"
                        :model-value="param.name"
                        :aria-label="t('page.system.messageRecord.manual.sms.paramName')"
                        :placeholder="t('page.system.messageRecord.manual.sms.paramName')"
                        @update:model-value="(v) => field.handleChange(updateParam(field.state.value, index, { name: String(v ?? '') }))"
                      />
                      <TextInput
                        class="flex-1"
                        :model-value="param.value"
                        :aria-label="t('page.system.messageRecord.manual.sms.paramValue')"
                        :placeholder="t('page.system.messageRecord.manual.sms.paramValue')"
                        @update:model-value="(v) => field.handleChange(updateParam(field.state.value, index, { value: String(v ?? '') }))"
                      />
                      <ActionIconButton
                        :label="t('common.delete')"
                        :tight="false"
                        variant="destructive"
                        @click="field.handleChange(field.state.value.filter((_, i) => i !== index))"
                      >
                        <X aria-hidden="true" />
                      </ActionIconButton>
                    </div>
                    <Button
                      type="button" variant="ghost" size="sm" class="self-start"
                      :disabled="field.state.value.length >= MANUAL_SMS_PARAMS_MAX"
                      @click="field.handleChange([...field.state.value, { name: '', value: '' }])"
                    >
                      <Plus class="size-4" aria-hidden="true" />
                      {{ t('page.system.messageTemplate.field.addParam') }}
                    </Button>
                  </div>
                </FormField>
              </template>
            </form.Field>
          </div>
        </div>
      </FormSection>

      <FormSection :title="t('page.system.messageRecord.manual.section.receivers')">
        <p v-if="values.receiverRules.length > 0" class="text-caption-muted">
          {{ t('page.system.messageRecord.manual.receiversHint') }}
        </p>
        <form.Field name="receiverRules">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" :errors="fieldErrors(field)">
              <ReceiverRuleList
                v-if="ruleCandidates"
                :rules="field.state.value"
                :candidates="ruleCandidates"
                :options="props.manual.receiverOptions.value"
                :loading="props.manual.optionsLoading.value"
                :exclude-types="excludeTypes"
                :empty-text="t('page.system.messageRecord.manual.ruleRequired')"
                :invalid-hint="(count) => t('page.system.messageScene.rule.invalidHint', { count })"
                @change="(v) => field.handleChange(v)"
              />
            </FormField>
          </template>
        </form.Field>
      </FormSection>
    </div>
  </FormSheet>
</template>
