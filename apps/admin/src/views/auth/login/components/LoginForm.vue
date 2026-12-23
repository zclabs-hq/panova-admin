<script setup lang="ts">
import type { IdentityType } from '@panova/framework/service/api'
import type { LoginCredential } from '@panova/framework/stores/auth'
import type { UseLoginCodeReturn } from '../composables/useLoginCode'
import type { PendingOAuthBinding } from '../composables/useLoginFlow'
import type { UseLoginOAuthReturn } from '../composables/useLoginOAuth'
import { LabeledCheckbox } from '@panova/framework/components/form'
import { STORAGE_KEY } from '@panova/framework/constants'
import { IDENTITY_TYPE, isOAuthIdentityType } from '@panova/framework/enums'
import { storage } from '@panova/framework/lib/storage'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import LoginCodeForm from './LoginCodeForm.vue'
import LoginConsent from './LoginConsent.vue'
import LoginMethodSwitcher from './LoginMethodSwitcher.vue'
import LoginOAuthPanel from './LoginOAuthPanel.vue'
import LoginPasswordForm from './LoginPasswordForm.vue'
import LoginPolicyDialog from './LoginPolicyDialog.vue'

// 登录表单区：当前方式的表单或二维码，下方是“记住我”和协议勾选，对所有方式生效；方式图标行放在最底部，填表单的方式都是两个输入项加登录按钮，切换时按钮、协议行和图标行位置不变
defineOptions({ name: 'LoginForm' })

const props = defineProps<{
  /** 当前登录方式 */
  method: IdentityType
  /** 图标行左侧填表单的方式 */
  formMethods: IdentityType[]
  /** 图标行右侧的扫码平台；两组合计不足两种时不显示图标行 */
  oauthMethods: IdentityType[]
  /** 验证码发送与倒计时 */
  code: UseLoginCodeReturn
  /** 扫码登录的二维码状态 */
  oauth: UseLoginOAuthReturn
  /** 待绑定的扫码账号；有值时登录按钮显示“登录并绑定” */
  binding?: Nullable<PendingOAuthBinding>
  /** 是否正在提交中 */
  loading?: boolean
  /** 提交中按钮显示的进度文案；不传时显示“登录中” */
  loadingText?: string
  /** 平台是否允许“记住我”；不允许时不显示勾选项，提交时按未勾选处理 */
  rememberMeEnabled?: boolean
  /** 父组件注入的提交动作 */
  onSubmit: (credential: LoginCredential, rememberMe: boolean) => Promise<void> | void
}>()

const emit = defineEmits<{
  /** 用户选择的方式 */
  (event: 'selectMethod', type: IdentityType): void
}>()

const { t } = useI18n()

/** 当前设备是否保持登录的选项 */
const { state: rememberMe, setValue: setRememberMe } = useBoolean()

/** 持久化的协议同意状态 */
const { state: privacyAgreed, setValue: setPrivacyAgreed } = useBoolean(
  storage.local.get(STORAGE_KEY.LOGIN_POLICY_AGREED),
)

/** 用户条款或隐私政策弹层的打开状态 */
const { state: policyOpen, setTrue: openPolicy } = useBoolean()

type PolicyType = 'terms' | 'privacy'

/** 当前准备展示的协议类型 */
const policyType = ref<PolicyType>('terms')

/** 绑定扫码账号时的登录按钮文案 */
const submitText = computed(() => (props.binding
  ? t('auth.oauth.loginAndBind')
  : undefined))

/** 图标行合计显示的方式数 */
const methodCount = computed(() => props.formMethods.length + props.oauthMethods.length)

/**
 * 同步隐私协议确认状态
 *
 * @param value 当前输入或选择的值
 */
function handlePrivacyChange(value: boolean | 'indeterminate') {
  const agreed = value === true

  setPrivacyAgreed(agreed)
  storage.local.set(STORAGE_KEY.LOGIN_POLICY_AGREED, agreed)
}

/**
 * 打开登录页对应的政策内容
 * @param type 需要打开的条款或隐私政策类型
 */
function handleOpenPolicy(type: PolicyType) {
  policyType.value = type
  openPolicy()
}

/**
 * 带上“记住我”勾选提交当前方式的凭据
 *
 * @param credential 当前方式填写的凭据
 */
async function handleSubmit(credential: LoginCredential) {
  await props.onSubmit(credential, props.rememberMeEnabled === true && rememberMe.value)
}
</script>

<template>
  <!-- 图标行和上方的表单、勾选项拉开一档，作为页面底部的独立区块 -->
  <div class="col gap-loose">
    <div class="col gap-base">
      <LoginPasswordForm
        v-if="props.method === IDENTITY_TYPE.ACCOUNT"
        :loading="props.loading"
        :loading-text="props.loadingText"
        :submit-text="submitText"
        :disabled="!privacyAgreed"
        :on-submit="handleSubmit"
      />
      <LoginOAuthPanel
        v-else-if="isOAuthIdentityType(props.method)"
        :identity-type="props.method"
        :oauth="props.oauth"
        :agreed="privacyAgreed"
        :remember-me="props.rememberMeEnabled === true && rememberMe"
        :loading="props.loading"
      />
      <!-- 邮箱和手机号各用一份表单，切换后重新填写 -->
      <LoginCodeForm
        v-else
        :key="props.method"
        :identity-type="props.method"
        :code="props.code"
        :loading="props.loading"
        :loading-text="props.loadingText"
        :submit-text="submitText"
        :disabled="!privacyAgreed"
        :on-submit="handleSubmit"
      />

      <div class="col gap-tight">
        <LabeledCheckbox
          v-if="props.rememberMeEnabled"
          :model-value="rememberMe"
          :label="t('auth.rememberMe')"
          class="text-description-muted"
          @update:model-value="setRememberMe"
        />
        <!-- 平台关闭“记住我”时用等高占位，保持图标行和协议行的位置不变 -->
        <div v-else class="min-h-control" aria-hidden="true" />

        <LoginConsent
          checkbox-id="privacy-agree"
          :model-value="privacyAgreed"
          @update:model-value="handlePrivacyChange"
          @open-policy="handleOpenPolicy"
        />
      </div>
    </div>

    <LoginMethodSwitcher
      v-if="methodCount > 1"
      :form-methods="props.formMethods"
      :oauth-methods="props.oauthMethods"
      :active="props.method"
      :disabled="props.loading"
      @select="emit('selectMethod', $event)"
    />
  </div>

  <LoginPolicyDialog v-model:open="policyOpen" :type="policyType" />
</template>
