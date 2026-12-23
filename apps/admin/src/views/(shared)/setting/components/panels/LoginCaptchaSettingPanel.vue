<script setup lang="ts">
import type { LoginCaptchaType } from '@panova/framework/enums'
import type { LoginCaptchaSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import { TriangleExclamationPoint } from '@lucide/vue'
import { SettingField, SettingItemCard, SettingNumberField } from '@panova/framework/components/setting'
import { LOGIN_CAPTCHA_TYPE, SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingSection from '../SettingSection.vue'

/** 登录人机验证策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置登录人机验证：总开关、登录前安全校验、图形验证的触发次数与有效期，以及 PC 端和移动端各自的验证方式
defineOptions({ name: 'LoginCaptchaSettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 按终端区分的验证码类型字段 */
type CaptchaTypesField = 'desktopCaptchaTypes' | 'mobileCaptchaTypes'

/** 每个终端单独一节：小标题和对应的验证方式字段 */
interface DeviceSection {
  title: string
  field: CaptchaTypesField
}

/** 可启用的验证码类型，即 tianai 开源版提供的四种 */
const CAPTCHA_TYPE_OPTIONS = computed<{ label: string, value: LoginCaptchaType }[]>(() => [
  {
    label: t('page.system.setting.panels.loginCaptcha.slider'),
    value: LOGIN_CAPTCHA_TYPE.SLIDER,
  },
  {
    label: t('page.system.setting.panels.loginCaptcha.rotate'),
    value: LOGIN_CAPTCHA_TYPE.ROTATE,
  },
  {
    label: t('page.system.setting.panels.loginCaptcha.concat'),
    value: LOGIN_CAPTCHA_TYPE.CONCAT,
  },
  {
    label: t('page.system.setting.panels.loginCaptcha.wordClick'),
    value: LOGIN_CAPTCHA_TYPE.WORD_IMAGE_CLICK,
  },
])

/** PC 端和移动端两节，参照登录会话安全按终端分节，顺序就是面板显示顺序 */
const DEVICE_SECTIONS = computed<DeviceSection[]>(() => [
  {
    title: t('page.system.setting.panels.loginCaptcha.desktopSection'),
    field: 'desktopCaptchaTypes',
  },
  {
    title: t('page.system.setting.panels.loginCaptcha.mobileSection'),
    field: 'mobileCaptchaTypes',
  },
])

/**
 * 账号验证阈值不小于首次锁定所需的失败次数时，先触发账号锁定，这里提示调整两项配置
 * IP 阈值仍可单独触发验证码；两项配置分属不同设置组，后端保存时未做交叉校验
 */
const lockMaxFailures = computed(() => {
  const draft = props.ctx.draft.value

  if (!draft || draft.loginCaptchaPolicy.accountCaptchaThreshold < draft.loginLockPolicy.maxFailures) {
    return null
  }
  return draft.loginLockPolicy.maxFailures
})

/**
 * 更新登录人机验证策略草稿，字段名与取值类型保持对应
 * @param key 要更新的人机验证策略字段
 * @param value 与字段对应的开关、阈值、验证码类型或分钟数
 */
function updateLoginCaptchaSetting<TKey extends keyof LoginCaptchaSettingResult>(
  key: TKey,
  value: LoginCaptchaSettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY, view => view.loginCaptchaPolicy, key, value)
}

/**
 * 更新某个终端启用的验证码类型；每个终端至少保留一种，取消最后一种时不生效，下拉框仍显示原来的选择
 * @param field PC 端或移动端的验证码类型字段
 * @param types 下拉框中选中的验证码类型
 */
function updateCaptchaTypes(field: CaptchaTypesField, types: LoginCaptchaType[]) {
  // 按选项顺序保存，不随勾选先后变化，避免只改了顺序也被当成有修改
  const next = CAPTCHA_TYPE_OPTIONS.value
    .map(option => option.value)
    .filter(value => types.includes(value))

  if (next.length > 0) {
    updateLoginCaptchaSetting(field, next)
  }
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_login_captcha_policy.label')"
    :description="t('page.system.setting.meta.group.security_login_captcha_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <!-- 参照登录会话安全按主题分节：总开关、登录前安全校验、图形验证，再按终端分节选择验证方式 -->
    <div class="divided-list">
      <SettingSection>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="enabled"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.enabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.enabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.enabled"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('enabled', value)"
          />
        </SettingField>
      </SettingSection>

      <SettingSection :title="t('page.system.setting.panels.loginCaptcha.powSection')">
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="powMaxNumber"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.powMaxNumber')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.powMaxNumber')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.powMaxNumber"
            :min="1000"
            :max="1000000"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('powMaxNumber', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="powTtlMinutes"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.powTtlMinutes')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.powTtlMinutes')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.powTtlMinutes"
            :min="1"
            :max="30"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('powTtlMinutes', value)"
          />
        </SettingField>
      </SettingSection>

      <SettingSection :title="t('page.system.setting.panels.loginCaptcha.captchaSection')">
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="accountCaptchaThreshold"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.accountCaptchaThreshold')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.accountCaptchaThreshold')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.accountCaptchaThreshold"
            :min="1"
            :max="100"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('accountCaptchaThreshold', value)"
          />
        </SettingField>
        <NoticeBar
          v-if="lockMaxFailures !== null"
          tone="warning"
          size="sm"
          class="flex items-start gap-tight"
        >
          <TriangleExclamationPoint class="mt-px size-3.5 shrink-0" aria-hidden="true" />
          <span>{{ t('page.system.setting.panels.loginCaptcha.thresholdConflict', { max: lockMaxFailures }) }}</span>
        </NoticeBar>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="ipCaptchaThreshold"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.ipCaptchaThreshold')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.ipCaptchaThreshold')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.ipCaptchaThreshold"
            :min="1"
            :max="1000"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('ipCaptchaThreshold', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="ipFailureWindowMinutes"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.ipFailureWindowMinutes')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.ipFailureWindowMinutes')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.ipFailureWindowMinutes"
            :min="1"
            :max="1440"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('ipFailureWindowMinutes', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          field="passTokenTtlMinutes"
          :label="t('page.system.setting.meta.field.security_login_captcha_policy.passTokenTtlMinutes')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_captcha_policy.passTokenTtlMinutes')"
        >
          <SettingNumberField
            :model-value="props.ctx.draft.value.loginCaptchaPolicy.passTokenTtlMinutes"
            :min="1"
            :max="10"
            :disabled="!editable"
            @update:model-value="value => updateLoginCaptchaSetting('passTokenTtlMinutes', value)"
          />
        </SettingField>
      </SettingSection>

      <SettingSection v-for="section in DEVICE_SECTIONS" :key="section.field" :title="section.title">
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_CAPTCHA_POLICY"
          :field="section.field"
          :label="t('page.system.setting.panels.loginCaptcha.captchaTypes')"
          :help="t(`page.system.setting.meta.fieldDesc.security_login_captcha_policy.${section.field}`)"
        >
          <div class="w-full min-w-0">
            <OptionSelect
              multiple
              :aria-label="t(`page.system.setting.meta.field.security_login_captcha_policy.${section.field}`)"
              :model-value="props.ctx.draft.value.loginCaptchaPolicy[section.field]"
              :options="CAPTCHA_TYPE_OPTIONS"
              search-mode="none"
              :disabled="!editable"
              @update:model-value="value => updateCaptchaTypes(section.field, value)"
            />
          </div>
        </SettingField>
      </SettingSection>
    </div>
  </SettingItemCard>
</template>
