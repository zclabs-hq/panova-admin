<script setup lang="ts">
import type { MessageSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { Textarea, TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { useFileDialog } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { EMAIL_LOGO_TYPES, useMessageEmailLogo } from '../../composables/useMessageEmailLogo'

/** 消息设置接收的参数 */
interface Props {
  /** 系统设置提供的编辑草稿和更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置系统访问地址、邮件页眉页脚和附件上限
defineOptions({ name: 'MessageSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 修改系统设置的消息设置草稿，保存由系统设置统一处理
 * @param key 要更新的字段
 * @param value 与字段匹配的取值
 */
function updateMessage<TKey extends keyof MessageSettingResult>(key: TKey, value: MessageSettingResult[TKey]) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.MESSAGE_POLICY, view => view.messagePolicy, key, value)
}

/** 邮件 Logo 上传状态，上传成功后写入草稿 */
const logo = useMessageEmailLogo(fileId => updateMessage('emailLogoFileId', fileId))

/** Logo 文件选择；选择后重置，便于再次选择同一文件 */
const { open: openLogoDialog, onChange: onLogoSelected } = useFileDialog({
  accept: EMAIL_LOGO_TYPES.join(','),
  multiple: false,
  reset: true,
})

onLogoSelected((selected) => {
  const file = selected?.[0]

  if (file)
    logo.upload(file)
})

/**
 * 逗号分隔的提醒天数，非法项保留为校验错误
 * @param value 当前输入值
 */
function updateReminderDays(value: string | number) {
  const text = String(value).trim()

  const days = text
    ? text.split(/[,，]/).map(part => part.trim()
        ? Number(part.trim())
        : Number.NaN)
    : []

  updateMessage('tenantExpiryReminderDays', [
    ...new Set(days),
  ])
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    :title="t('page.system.setting.meta.group.system_message.label')"
    :description="t('page.system.setting.meta.group.system_message.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="accessUrl"
        :label="t('page.system.setting.meta.field.system_message.accessUrl')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.accessUrl')"
      >
        <TextInput
          v-bind="control"
          :model-value="props.ctx.draft.value.messagePolicy.accessUrl"
          class="w-full min-w-0"
          :maxlength="300"
          :disabled="!editable"
          @update:model-value="value => updateMessage('accessUrl', String(value ?? '').trim())"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="emailLogoFileId"
        :label="t('page.system.setting.meta.field.system_message.emailLogoFileId')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.emailLogoFileId')"
      >
        <div class="row flex-wrap gap-tight">
          <img
            v-if="logo.preview.value"
            :src="logo.preview.value"
            :alt="logo.fileName.value"
            class="h-10 max-w-40 rounded border object-contain"
          >
          <span class="text-description-muted">
            {{ props.ctx.draft.value.messagePolicy.emailLogoFileId
              ? (logo.fileName.value || t('page.system.setting.message.logoSet'))
              : t('common.unset') }}
          </span>
          <LoadingButton
            variant="outline"
            size="sm"
            :loading="logo.uploading.value"
            :disabled="!editable"
            @click="openLogoDialog()"
          >
            {{ t('page.system.setting.message.logoUpload') }}
          </LoadingButton>
          <Button
            v-if="props.ctx.draft.value.messagePolicy.emailLogoFileId"
            variant="outline"
            size="sm"
            :disabled="!editable || logo.uploading.value"
            @click="logo.clear"
          >
            {{ t('common.clear') }}
          </Button>
        </div>
      </SettingField>

      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="emailCompanyName"
        :label="t('page.system.setting.meta.field.system_message.emailCompanyName')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.emailCompanyName')"
      >
        <TextInput
          v-bind="control"
          :model-value="props.ctx.draft.value.messagePolicy.emailCompanyName"
          class="w-full min-w-0"
          :maxlength="100"
          :disabled="!editable"
          @update:model-value="value => updateMessage('emailCompanyName', String(value ?? ''))"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="emailFooter"
        :label="t('page.system.setting.meta.field.system_message.emailFooter')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.emailFooter')"
      >
        <Textarea
          v-bind="control"
          :model-value="props.ctx.draft.value.messagePolicy.emailFooter"
          class="w-full min-w-0"
          rows="3"
          :maxlength="500"
          :disabled="!editable"
          @update:model-value="value => updateMessage('emailFooter', String(value ?? ''))"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="attachmentMaxCount"
        :label="t('page.system.setting.meta.field.system_message.attachmentMaxCount')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.attachmentMaxCount')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.messagePolicy.attachmentMaxCount"
          :min="1"
          :max="20"
          :disabled="!editable"
          @update:model-value="value => updateMessage('attachmentMaxCount', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="attachmentMaxTotalMb"
        :label="t('page.system.setting.meta.field.system_message.attachmentMaxTotalMb')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.attachmentMaxTotalMb')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.messagePolicy.attachmentMaxTotalMb"
          :min="1"
          :max="20"
          :disabled="!editable"
          @update:model-value="value => updateMessage('attachmentMaxTotalMb', value)"
        />
      </SettingField>

      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="deliveryRetentionDays"
        :label="t('page.system.setting.meta.field.system_message.deliveryRetentionDays')"
        :help="t('page.system.setting.meta.fieldDesc.system_message.deliveryRetentionDays')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.messagePolicy.deliveryRetentionDays"
          :min="0"
          :max="3650"
          :disabled="!editable"
          @update:model-value="value => updateMessage('deliveryRetentionDays', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.MESSAGE_POLICY"
        field="tenantExpiryReminderDays"
        :label="t('tenantQuota.reminderDays')"
        :help="t('tenantQuota.reminderDaysHint')"
      >
        <TextInput
          v-bind="control"
          :model-value="(props.ctx.draft.value.messagePolicy.tenantExpiryReminderDays ?? []).join(', ')"
          :disabled="!editable"
          class="w-full min-w-0"
          @update:model-value="updateReminderDays"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
