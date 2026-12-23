<script setup lang="ts">
import type { LoginIdentitySettingResult, OAuthIdentityType, OAuthLoginSettingResult } from '@panova/framework/service/api'
import type { UseSettingCenterReturn } from '../../composables/useSettingCenter'
import type { OAuthCredentialErrors } from '../../shared/oauth-login'
import { SettingField, SettingItemCard } from '@panova/framework/components/setting'
import { IDENTITY_TYPE, OAUTH_IDENTITY_TYPES, SETTING_DEFINITION_TYPE } from '@panova/framework/enums'
import { toOAuthProviderSegment } from '@panova/framework/lib/oauth-authorization'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildDefaultRedirectUri, OAUTH_LOGIN_FIELDS } from '../../shared/oauth-login'
import OAuthLoginCredentials from '../OAuthLoginCredentials.vue'
import SettingSection from '../SettingSection.vue'

/** 登录身份策略由共享系统设置持有草稿 */
interface Props {
  /** 当前设置层的草稿与更新方法 */
  ctx: UseSettingCenterReturn
}

// 配置邮箱与短信验证码登录、“记住我”、异常登录提醒及扫码登录凭据
defineOptions({ name: 'LoginIdentitySettingPanel' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 使用单份网站配置的既有平台 */
const WEB_OAUTH_TYPES = OAUTH_IDENTITY_TYPES.filter((type): type is Exclude<OAuthIdentityType, 'WECHAT'> => type !== IDENTITY_TYPE.WECHAT)

/** 扫码平台字段只属于平台，租户层看不到时整节隐藏 */
const oauthVisible = computed(() => OAUTH_IDENTITY_TYPES.some(type =>
  props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, OAUTH_LOGIN_FIELDS[type])))

/**
 * 更新登录身份策略草稿，字段名与取值类型保持对应
 * @param key 要更新的策略字段
 * @param value 新的字段值
 */
function updateLoginIdentitySetting<TKey extends keyof LoginIdentitySettingResult>(
  key: TKey,
  value: LoginIdentitySettingResult[TKey],
) {
  props.ctx.updateField(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, view => view.loginIdentityPolicy, key, value)
}

/** 草稿还没加载时使用的关闭状态 */
const DISABLED_OAUTH_LOGIN: Readonly<OAuthLoginSettingResult> = Object.freeze({
  enabled: false,
  redirectUri: null,
  appId: null,
  agentId: null,
  appSecret: null,
})

/**
 * 草稿中的扫码平台配置
 *
 * @param type 扫码平台
 * @returns 平台配置
 */
function oauthLoginOf(type: Exclude<OAuthIdentityType, 'WECHAT'>): Readonly<OAuthLoginSettingResult> {
  return props.ctx.draft.value?.loginIdentityPolicy[OAUTH_LOGIN_FIELDS[type]] ?? DISABLED_OAUTH_LOGIN
}

/**
 * 合并修改到扫码平台配置
 *
 * @param type 扫码平台
 * @param patch 修改的字段
 */
function updateOAuthLogin(type: Exclude<OAuthIdentityType, 'WECHAT'>, patch: Partial<OAuthLoginSettingResult>) {
  updateLoginIdentitySetting(OAUTH_LOGIN_FIELDS[type], {
    ...oauthLoginOf(type),
    ...patch,
  })
}

/**
 * 扫码平台各字段的校验错误，从设置组的错误里按平台字段取出
 *
 * @param type 扫码平台
 * @returns 字段错误
 */
function oauthErrorsOf(type: Exclude<OAuthIdentityType, 'WECHAT'>): OAuthCredentialErrors {
  const prefix = `${OAUTH_LOGIN_FIELDS[type]}.`

  return Object.fromEntries(Object.entries(props.ctx.validationErrors.value)
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, message]) => [
      path.slice(prefix.length),
      message,
    ]))
}

/**
 * 拨动扫码平台开关；第一次开启时按当前访问地址填好回调地址
 *
 * @param type 扫码平台
 * @param enabled 开关状态
 */
function toggleOAuthLogin(type: Exclude<OAuthIdentityType, 'WECHAT'>, enabled: boolean) {
  // 已填写的回调地址；接口把未填写的值返回为空串，和 null 一样按未填写处理
  const current = oauthLoginOf(type).redirectUri

  updateOAuthLogin(type, {
    enabled,
    redirectUri: enabled && !current
      ? buildDefaultRedirectUri(toOAuthProviderSegment(type), window.location.origin, import.meta.env.BASE_URL)
      : current,
  })
}

/** 微信各端的配置键 */
type WeChatApp = keyof LoginIdentitySettingResult['wechatLogin']

/** 微信配置的显示顺序 */
const WECHAT_APPS: readonly WeChatApp[] = Object.freeze(['web', 'mobileApp', 'miniProgram'])

/**
 * 修改微信某端的配置，保留其他端的凭据
 * @param app 应用端
 * @param patch 本次修改
 */
function updateWeChat(app: WeChatApp, patch: Partial<OAuthLoginSettingResult>) {
  const current = props.ctx.draft.value?.loginIdentityPolicy.wechatLogin ?? {
    web: { ...DISABLED_OAUTH_LOGIN },
    mobileApp: { ...DISABLED_OAUTH_LOGIN },
    miniProgram: { ...DISABLED_OAUTH_LOGIN },
  }

  updateLoginIdentitySetting('wechatLogin', {
    ...current,
    [app]: {
      ...(current[app] ?? DISABLED_OAUTH_LOGIN),
      ...patch,
    },
  })
}

/**
 * 开启网站应用时补齐回调地址，App 和小程序不使用回调地址
 * @param app 应用端
 * @param enabled 是否启用
 */
function toggleWeChat(app: WeChatApp, enabled: boolean) {
  const current = props.ctx.draft.value?.loginIdentityPolicy.wechatLogin?.[app]?.redirectUri

  updateWeChat(app, {
    enabled,
    ...(app === 'web' && enabled && !current
      ? {
          redirectUri: buildDefaultRedirectUri('wechat', window.location.origin, import.meta.env.BASE_URL),
        }
      : {}),
  })
}

/**
 * 读取微信某端的校验错误
 * @param app 应用端
 * @returns 字段错误
 */
function wechatErrorsOf(app: WeChatApp): OAuthCredentialErrors {
  const prefix = `wechatLogin.${app}.`

  return Object.fromEntries(Object.entries(props.ctx.validationErrors.value)
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, message]) => [
      path.slice(prefix.length),
      message,
    ]))
}
</script>

<template>
  <SettingItemCard
    v-if="props.ctx.draft.value"
    sensitive
    :title="t('page.system.setting.meta.group.security_login_identity_policy.label')"
    :description="t('page.system.setting.meta.group.security_login_identity_policy.desc')"
    :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
    :override-state="props.ctx.overrideState.value"
    :revert-disabled="props.ctx.saving.value"
    @revert="props.ctx.revertActiveSetting"
  >
    <div class="divided-list">
      <SettingSection>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
          field="emailLoginEnabled"
          :label="t('page.system.setting.meta.field.security_login_identity_policy.emailLoginEnabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_identity_policy.emailLoginEnabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.loginIdentityPolicy.emailLoginEnabled"
            :disabled="!editable"
            @update:model-value="value => updateLoginIdentitySetting('emailLoginEnabled', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
          field="phoneLoginEnabled"
          :label="t('page.system.setting.meta.field.security_login_identity_policy.phoneLoginEnabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_identity_policy.phoneLoginEnabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.loginIdentityPolicy.phoneLoginEnabled"
            :disabled="!editable"
            @update:model-value="value => updateLoginIdentitySetting('phoneLoginEnabled', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
          field="rememberMeEnabled"
          :label="t('page.system.setting.meta.field.security_login_identity_policy.rememberMeEnabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_identity_policy.rememberMeEnabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.loginIdentityPolicy.rememberMeEnabled"
            :disabled="!editable"
            @update:model-value="value => updateLoginIdentitySetting('rememberMeEnabled', value)"
          />
        </SettingField>
        <SettingField
          v-slot="{ editable }"
          :ctx="props.ctx"
          :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
          field="unusualLoginAlertEnabled"
          :label="t('page.system.setting.meta.field.security_login_identity_policy.unusualLoginAlertEnabled')"
          :help="t('page.system.setting.meta.fieldDesc.security_login_identity_policy.unusualLoginAlertEnabled')"
        >
          <Switch
            :model-value="props.ctx.draft.value.loginIdentityPolicy.unusualLoginAlertEnabled"
            :disabled="!editable"
            @update:model-value="value => updateLoginIdentitySetting('unusualLoginAlertEnabled', value)"
          />
        </SettingField>
      </SettingSection>

      <!-- 扫码平台开启后在下方填写应用凭据，和其他字段一起保存 -->
      <SettingSection
        v-if="oauthVisible"
        :title="t('page.system.setting.panels.oauthLogin.title')"
        :description="t('page.system.setting.panels.oauthLogin.desc')"
      >
        <template v-for="type in WEB_OAUTH_TYPES" :key="type">
          <SettingField
            v-slot="{ editable }"
            :ctx="props.ctx"
            :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
            :field="OAUTH_LOGIN_FIELDS[type]"
            :label="t(`page.system.setting.meta.field.security_login_identity_policy.${OAUTH_LOGIN_FIELDS[type]}`)"
            :help="t(`page.system.setting.meta.fieldDesc.security_login_identity_policy.${OAUTH_LOGIN_FIELDS[type]}`)"
          >
            <Switch
              :model-value="oauthLoginOf(type).enabled"
              :disabled="!editable"
              @update:model-value="value => toggleOAuthLogin(type, value)"
            />
          </SettingField>
          <OAuthLoginCredentials
            v-if="oauthLoginOf(type).enabled && props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, OAUTH_LOGIN_FIELDS[type])"
            child
            :identity-type="type"
            :value="oauthLoginOf(type)"
            :editable="props.ctx.fieldEditable(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, OAUTH_LOGIN_FIELDS[type])"
            :errors="oauthErrorsOf(type)"
            @update="patch => updateOAuthLogin(type, patch)"
          />
        </template>
        <template v-for="app in WECHAT_APPS" :key="app">
          <SettingField
            v-slot="{ editable }"
            :ctx="props.ctx"
            :setting-key="SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY"
            field="wechatLogin"
            :label="t(`page.system.setting.panels.oauthLogin.wechat.${app}`)"
            :help="t(`page.system.setting.panels.oauthLogin.wechat.${app}Desc`)"
          >
            <Switch
              :model-value="props.ctx.draft.value.loginIdentityPolicy.wechatLogin?.[app]?.enabled ?? false"
              :disabled="!editable"
              @update:model-value="value => toggleWeChat(app, value)"
            />
          </SettingField>
          <OAuthLoginCredentials
            v-if="props.ctx.draft.value.loginIdentityPolicy.wechatLogin?.[app]?.enabled && props.ctx.fieldVisible(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, 'wechatLogin')"
            child
            :identity-type="IDENTITY_TYPE.WECHAT"
            :value="props.ctx.draft.value.loginIdentityPolicy.wechatLogin[app]"
            :hide-redirect-uri="app !== 'web'"
            :editable="props.ctx.fieldEditable(SETTING_DEFINITION_TYPE.LOGIN_IDENTITY_POLICY, 'wechatLogin')"
            :errors="wechatErrorsOf(app)"
            @update="patch => updateWeChat(app, patch)"
          />
        </template>
      </SettingSection>
    </div>
  </SettingItemCard>
</template>
