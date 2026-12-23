<script setup lang="ts">
import type { LoginLockSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { useI18n } from 'vue-i18n'

/** 登录失败锁定策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置连续失败次数的保留时长、每次锁定的失败次数，以及首次和最长锁定时长
defineOptions({ name: 'LoginLockSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/**
 * 更新登录失败锁定策略草稿，字段名与取值类型保持对应
 * @param key 要更新的锁定策略字段
 * @param value 与字段对应的分钟数或次数
 */
function updateLoginLockSetting<TKey extends keyof LoginLockSettingResult>(
  key: TKey,
  value: LoginLockSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY, view => view.loginLockPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_login_lock_policy.label')"
    :description="t('page.system.setting.meta.group.security_login_lock_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="col">
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY"
        field="failureWindowMinutes"
        :label="t('page.system.setting.meta.field.security_login_lock_policy.failureWindowMinutes')"
        :help="t('page.system.setting.meta.fieldDesc.security_login_lock_policy.failureWindowMinutes')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.loginLockPolicy.failureWindowMinutes"
          :min="1"
          :max="10080"
          :disabled="!editable"
          @update:model-value="value => updateLoginLockSetting('failureWindowMinutes', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY"
        field="maxFailures"
        :label="t('page.system.setting.meta.field.security_login_lock_policy.maxFailures')"
        :help="t('page.system.setting.meta.fieldDesc.security_login_lock_policy.maxFailures')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.loginLockPolicy.maxFailures"
          :min="3"
          :max="100"
          :disabled="!editable"
          @update:model-value="value => updateLoginLockSetting('maxFailures', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY"
        field="lockMinutes"
        :label="t('page.system.setting.meta.field.security_login_lock_policy.lockMinutes')"
        :help="t('page.system.setting.meta.fieldDesc.security_login_lock_policy.lockMinutes')"
      >
        <SettingNumberField
          :model-value="props.ctx.draft.value.loginLockPolicy.lockMinutes"
          :min="1"
          :max="1440"
          :disabled="!editable"
          @update:model-value="value => updateLoginLockSetting('lockMinutes', value)"
        />
      </SettingField>
      <SettingField
        v-slot="{ editable, control }"
        :ctx="props.ctx"
        :setting-key="SETTING_DEFINITION_TYPE.LOGIN_LOCK_POLICY"
        field="maxLockMinutes"
        :label="t('page.system.setting.meta.field.security_login_lock_policy.maxLockMinutes')"
        :help="t('page.system.setting.meta.fieldDesc.security_login_lock_policy.maxLockMinutes')"
      >
        <SettingNumberField
          v-bind="control"
          :model-value="props.ctx.draft.value.loginLockPolicy.maxLockMinutes"
          :min="1"
          :max="10080"
          :disabled="!editable"
          @update:model-value="value => updateLoginLockSetting('maxLockMinutes', value)"
        />
      </SettingField>
    </div>
  </SettingItemCard>
</template>
