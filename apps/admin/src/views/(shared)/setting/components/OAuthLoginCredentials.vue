<script setup lang="ts">
import type { OAuthIdentityType, OAuthLoginSettingResult } from '@panova/framework/service/api'
import type { OAuthCredentialErrors } from '../shared/oauth-login'
import { FormField } from '@panova/framework/components/form'
import { PreferenceFieldRow } from '@panova/framework/components/preferences'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { toOAuthProviderSegment } from '@panova/framework/lib/oauth-authorization'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { toNullableText } from '@panova/utils/value'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getOAuthCallbackPath, OAUTH_REDIRECT_URI_MAX_LENGTH, OAUTH_SECRET_MASK } from '../shared/oauth-login'

// 扫码平台凭据编辑，变更写入设置草稿，密钥留空时保持原值
defineOptions({ name: 'OAuthLoginCredentials' })

const props = defineProps<{
  /** 扫码平台 */
  identityType: OAuthIdentityType
  /** 作为开关子项缩进 */
  child?: boolean
  /** App 和小程序无需网站回调地址 */
  hideRedirectUri?: boolean
  /** 草稿中的平台配置 */
  value: OAuthLoginSettingResult
  /** 当前身份能否修改 */
  editable: boolean
  /** 保存前校验出的字段错误 */
  errors: OAuthCredentialErrors
}>()

const emit = defineEmits<{
  /** 只含修改字段的配置 */
  (event: 'update', patch: Partial<OAuthLoginSettingResult>): void
}>()

const { t } = useI18n()

/** 插件标识，用于回调路径和字段名称的文案 key */
const provider = computed(() => toOAuthProviderSegment(props.identityType))

/** 是否已经保存过密钥；输入新值后又清空时恢复为掩码，草稿与保存前保持一致 */
const secretSaved = ref(props.value.appSecret === OAUTH_SECRET_MASK)

watch(() => props.value.appSecret, (secret) => {
  if (secret === OAUTH_SECRET_MASK)
    secretSaved.value = true
})

/**
 * 字段名称，按平台区分叫法
 *
 * @param key 配置字段
 * @returns 当前语言的字段名称
 */
function labelOf(key: 'appId' | 'agentId' | 'appSecret'): string {
  return t(`page.system.setting.panels.oauthLogin.fields.${provider.value}.${key}`)
}

/**
 * 修改应用密钥；清空时已保存过的密钥恢复为掩码，后端沿用原密钥
 *
 * @param value 输入的密钥
 */
function updateSecret(value: string | number) {
  // 输入的密钥文本，首尾空白由后端保存时去掉
  const secret = toNullableText(value, { trim: false })

  emit('update', { appSecret: secret ?? (secretSaved.value ? OAUTH_SECRET_MASK : null) })
}
</script>

<template>
  <div class="col">
    <PreferenceFieldRow
      v-if="!props.hideRedirectUri"
      :child="props.child"
      :label="t('page.system.setting.panels.oauthLogin.redirectUri')"
      :description="t('page.system.setting.panels.oauthLogin.redirectUriHint', { path: getOAuthCallbackPath(provider) })"
    >
      <FormField v-slot="{ control }" class="w-full min-w-0" :errors="props.errors.redirectUri">
        <TextInput
          v-bind="control"
          type="url"
          :model-value="props.value.redirectUri ?? ''"
          :maxlength="OAUTH_REDIRECT_URI_MAX_LENGTH"
          :disabled="!props.editable"
          :aria-label="t('page.system.setting.panels.oauthLogin.redirectUri')"
          @update:model-value="value => emit('update', { redirectUri: toNullableText(value, { trim: false }) })"
        />
      </FormField>
    </PreferenceFieldRow>
    <PreferenceFieldRow :child="props.child" :label="labelOf('appId')">
      <FormField v-slot="{ control }" class="w-full min-w-0" :errors="props.errors.appId">
        <TextInput
          v-bind="control"
          :model-value="props.value.appId ?? ''"
          :maxlength="128"
          :disabled="!props.editable"
          :aria-label="labelOf('appId')"
          @update:model-value="value => emit('update', { appId: toNullableText(value, { trim: false }) })"
        />
      </FormField>
    </PreferenceFieldRow>
    <PreferenceFieldRow v-if="props.identityType === IDENTITY_TYPE.WECOM" :child="props.child" :label="labelOf('agentId')">
      <FormField v-slot="{ control }" class="w-full min-w-0" :errors="props.errors.agentId">
        <TextInput
          v-bind="control"
          :model-value="props.value.agentId ?? ''"
          :maxlength="64"
          :disabled="!props.editable"
          :aria-label="labelOf('agentId')"
          @update:model-value="value => emit('update', { agentId: toNullableText(value, { trim: false }) })"
        />
      </FormField>
    </PreferenceFieldRow>
    <PreferenceFieldRow :child="props.child" :label="labelOf('appSecret')">
      <FormField v-slot="{ control }" class="w-full min-w-0" :errors="props.errors.appSecret">
        <TextInput
          v-bind="control"
          type="password"
          autocomplete="new-password"
          :model-value="props.value.appSecret === OAUTH_SECRET_MASK ? '' : (props.value.appSecret ?? '')"
          :disabled="!props.editable"
          :placeholder="secretSaved ? t('fields.secretKept') : undefined"
          :aria-label="labelOf('appSecret')"
          @update:model-value="updateSecret"
        />
      </FormField>
    </PreferenceFieldRow>
  </div>
</template>
