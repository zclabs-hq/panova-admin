<script setup lang="ts">
import type { PasswordSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { Switch } from '@panova/ui/components/ui/switch'
import { useI18n } from 'vue-i18n'

/** 密码策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 设置密码最小长度、复杂度与有效期
defineOptions({ name: 'PasswordSettingPanel' })

// 密码安全策略面板只通过系统设置上下文读取和更新草稿
const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新密码策略草稿，字段名与取值类型保持对应
 * @param key 要更新的密码策略字段
 * @param value 与字段对应的策略取值
 */
function updatePasswordSetting<TKey extends keyof PasswordSettingResult>(
  key: TKey,
  value: PasswordSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.PASSWORD_POLICY, view => view.passwordPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_password_policy.label')"
    :description="t('page.system.setting.meta.group.security_password_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="minLength"
        :label="t('page.system.setting.meta.field.security_password_policy.minLength')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.minLength')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.passwordPolicy.minLength"
          :min="6"
          :max="32"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('minLength', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="requireUppercase"
        :label="t('page.system.setting.meta.field.security_password_policy.requireUppercase')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.requireUppercase')"
      >
        <Switch
          :model-value="props.ctx.draft.value.passwordPolicy.requireUppercase"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('requireUppercase', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="requireLowercase"
        :label="t('page.system.setting.meta.field.security_password_policy.requireLowercase')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.requireLowercase')"
      >
        <Switch
          :model-value="props.ctx.draft.value.passwordPolicy.requireLowercase"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('requireLowercase', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="requireNumber"
        :label="t('page.system.setting.meta.field.security_password_policy.requireNumber')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.requireNumber')"
      >
        <Switch
          :model-value="props.ctx.draft.value.passwordPolicy.requireNumber"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('requireNumber', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="requireSymbol"
        :label="t('page.system.setting.meta.field.security_password_policy.requireSymbol')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.requireSymbol')"
      >
        <Switch
          :model-value="props.ctx.draft.value.passwordPolicy.requireSymbol"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('requireSymbol', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="expireDays"
        :label="t('page.system.setting.meta.field.security_password_policy.expireDays')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.expireDays')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.passwordPolicy.expireDays"
          :min="0"
          :max="365"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('expireDays', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="expireRemindDays"
        :label="t('page.system.setting.meta.field.security_password_policy.expireRemindDays')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.expireRemindDays')"
      >
        <SettingNumberField
          v-bind="control"
          :model-value="props.ctx.draft.value.passwordPolicy.expireRemindDays"
          :min="0"
          :max="365"
          :disabled="!editable || props.ctx.draft.value.passwordPolicy.expireDays === 0"
          @update:model-value="value => updatePasswordSetting('expireRemindDays', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.PASSWORD_POLICY"
        field="requireChangeAfterReset"
        :label="t('page.system.setting.meta.field.security_password_policy.requireChangeAfterReset')"
        :help="t('page.system.setting.meta.fieldDesc.security_password_policy.requireChangeAfterReset')"
      >
        <Switch
          v-bind="control"
          :model-value="props.ctx.draft.value.passwordPolicy.requireChangeAfterReset"
          :disabled="!editable"
          @update:model-value="value => updatePasswordSetting('requireChangeAfterReset', value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
