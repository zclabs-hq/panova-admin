<script setup lang="ts">
import type { LoginDevice } from '@panova/framework/enums'
import type { LoginSessionSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, LOGIN_DEVICE, SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { formatDurationFromMinutes } from '@panova/framework/lib/dayjs'
import { useI18n } from 'vue-i18n'
import SettingSection from '../SettingSection.vue'

/** 登录会话策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 按终端配置在线数和免登录保持时长
defineOptions({ name: 'LoginSessionSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 登录设备字典 */
const deviceDict = useDict(DICT_TYPE.LOGIN_DEVICE)

/** 会话策略草稿中的字段名，将每种设备对应的两个字段集中在一份配置中 */
type SessionField = keyof LoginSessionSettingResult

/** 每个终端包含在线数和免登录时长两个字段，顺序就是面板显示顺序 */
interface DeviceSection {
  device: LoginDevice
  maxField: SessionField
  minutesField: SessionField
}

/** 终端策略的展示顺序及字段对应关系 */
const DEVICE_SECTIONS: DeviceSection[] = [
  { device: LOGIN_DEVICE.WEB, maxField: 'webMaxSessions', minutesField: 'webRetentionMinutes' },
  { device: LOGIN_DEVICE.MOBILE_APP, maxField: 'mobileAppMaxSessions', minutesField: 'mobileAppRetentionMinutes' },
  { device: LOGIN_DEVICE.MINI_PROGRAM, maxField: 'miniProgramMaxSessions', minutesField: 'miniProgramRetentionMinutes' },
  { device: LOGIN_DEVICE.PDA_APP, maxField: 'pdaAppMaxSessions', minutesField: 'pdaAppRetentionMinutes' },
]

/**
 * 更新登录会话策略草稿，字段名与取值类型保持对应
 * @param key 要更新的会话策略字段
 * @param value 与字段对应的在线数或保留时长
 */
function updateLoginSessionSetting<TKey extends keyof LoginSessionSettingResult>(
  key: TKey,
  value: LoginSessionSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY, view => view.loginSessionPolicy, key, value)
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_login_session_policy.label')"
    :description="t('page.system.setting.meta.group.security_login_session_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="divided-list">
      <SettingSection
        v-for="section in DEVICE_SECTIONS"
        :key="section.device"
        :title="deviceDict.label(section.device)"
      >
        <SettingField
          v-slot="{ editable, control }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY"
          :field="section.maxField"
          :label="t('page.system.setting.center.sessionMaxLabel')"
          :help="t('page.system.setting.center.sessionMaxHelp')"
        >
          <SettingNumberField
            v-bind="control"
            :model-value="props.ctx.draft.value.loginSessionPolicy[section.maxField]"
            :min="-1"
            :max="50"
            :disabled="!editable"
            @update:model-value="value => updateLoginSessionSetting(section.maxField, value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY"
          :field="section.minutesField"
          :label="t('page.system.setting.center.sessionRetentionLabel')"
          :help="section.device === LOGIN_DEVICE.WEB ? t('page.system.setting.center.sessionRememberedRetentionHelp') : t('page.system.setting.center.sessionRetentionHelp')"
        >
          <div class="grid w-full min-w-0 grid-cols-12 items-center gap-tight">
            <span class="col-span-6 text-caption-muted">
              ≈ {{ formatDurationFromMinutes(props.ctx.draft.value.loginSessionPolicy[section.minutesField]) }}
            </span>
            <SettingNumberField
              class="col-span-6"
              :model-value="props.ctx.draft.value.loginSessionPolicy[section.minutesField]"
              :min="60"
              :max="525600"
              :disabled="!editable"
              @update:model-value="value => updateLoginSessionSetting(section.minutesField, value)"
            />
          </div>
        </SettingField>
        <!-- 只有网页端区分是否记住登录：免登录时长对勾选“记住我”的登录生效，未勾选时按这里的时长 -->
        <SettingField
          v-if="section.device === LOGIN_DEVICE.WEB"
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_SESSION_POLICY"
          field="webSessionMinutes"
          :label="t('page.system.setting.center.sessionUnrememberedLabel')"
          :help="t('page.system.setting.center.sessionUnrememberedHelp')"
        >
          <div class="grid w-full min-w-0 grid-cols-12 items-center gap-tight">
            <span class="col-span-6 text-caption-muted">
              ≈ {{ formatDurationFromMinutes(props.ctx.draft.value.loginSessionPolicy.webSessionMinutes) }}
            </span>
            <SettingNumberField
              class="col-span-6"
              :model-value="props.ctx.draft.value.loginSessionPolicy.webSessionMinutes"
              :min="60"
              :max="525600"
              :disabled="!editable"
              @update:model-value="value => updateLoginSessionSetting('webSessionMinutes', value)"
            />
          </div>
        </SettingField>
      </SettingSection>
    </div>
  </SettingItemCard>
</template>
