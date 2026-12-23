<script setup lang="ts">
import type { VerifyCodeSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'

/** 验证码发送策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置验证码的有效期、重发间隔、可输错次数，以及同一地址和同一 IP 每天的发送上限
defineOptions({ name: 'VerifyCodeSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新验证码策略草稿，字段名与取值类型保持对应
 * @param key 要更新的策略字段
 * @param value 与字段对应的分钟数、秒数或次数
 */
function updateVerifyCodeSetting<TKey extends keyof VerifyCodeSettingResult>(
  key: TKey,
  value: VerifyCodeSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY, view => view.verifyCodePolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_verify_code_policy.label')"
    :description="t('page.system.setting.meta.group.security_verify_code_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
        field="ttlMinutes"
        :label="t('page.system.setting.meta.field.security_verify_code_policy.ttlMinutes')"
        :help="t('page.system.setting.meta.fieldDesc.security_verify_code_policy.ttlMinutes')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.verifyCodePolicy.ttlMinutes"
          :min="1"
          :max="30"
          :disabled="!editable"
          @update:model-value="value => updateVerifyCodeSetting('ttlMinutes', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
        field="resendSeconds"
        :label="t('page.system.setting.meta.field.security_verify_code_policy.resendSeconds')"
        :help="t('page.system.setting.meta.fieldDesc.security_verify_code_policy.resendSeconds')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.verifyCodePolicy.resendSeconds"
          :min="30"
          :max="600"
          :disabled="!editable"
          @update:model-value="value => updateVerifyCodeSetting('resendSeconds', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
        field="maxAttempts"
        :label="t('page.system.setting.meta.field.security_verify_code_policy.maxAttempts')"
        :help="t('page.system.setting.meta.fieldDesc.security_verify_code_policy.maxAttempts')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.verifyCodePolicy.maxAttempts"
          :min="1"
          :max="10"
          :disabled="!editable"
          @update:model-value="value => updateVerifyCodeSetting('maxAttempts', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
        field="dailyLimitPerTarget"
        :label="t('page.system.setting.meta.field.security_verify_code_policy.dailyLimitPerTarget')"
        :help="t('page.system.setting.meta.fieldDesc.security_verify_code_policy.dailyLimitPerTarget')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.verifyCodePolicy.dailyLimitPerTarget"
          :min="1"
          :max="100"
          :disabled="!editable"
          @update:model-value="value => updateVerifyCodeSetting('dailyLimitPerTarget', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.VERIFY_CODE_POLICY"
        field="dailyLimitPerIp"
        :label="t('page.system.setting.meta.field.security_verify_code_policy.dailyLimitPerIp')"
        :help="t('page.system.setting.meta.fieldDesc.security_verify_code_policy.dailyLimitPerIp')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.verifyCodePolicy.dailyLimitPerIp"
          :min="1"
          :max="10000"
          :disabled="!editable"
          @update:model-value="value => updateVerifyCodeSetting('dailyLimitPerIp', value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
