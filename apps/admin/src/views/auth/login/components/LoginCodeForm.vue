<script setup lang="ts">
import type { ContactIdentityType } from '@panova/framework/service/api'
import type { LoginCredential } from '@panova/framework/stores/auth'
import type { UseLoginCodeReturn } from '../composables/useLoginCode'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { fieldErrors, toDynamicSchema, VALIDATION_PATTERN, VERIFY_CODE_LENGTH } from '@panova/framework/lib/form'
import { PhoneInput, TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Label } from '@panova/ui/components/ui/label'
import { composePhone, DEFAULT_PHONE_COUNTRY_CODE, isValidPhone } from '@panova/utils/phone'
import { revalidateLogic, useForm, useStore } from '@tanstack/vue-form'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'

// 验证码登录表单：地址、验证码和登录按钮；发送和倒计时由页面传入的 code 处理
defineOptions({ name: 'LoginCodeForm' })

const props = defineProps<{
  /** 邮箱或手机号 */
  identityType: ContactIdentityType
  /** 验证码发送与倒计时 */
  code: UseLoginCodeReturn
  /** 是否正在提交中 */
  loading?: boolean
  /** 提交中按钮显示的进度文案；不传时显示“登录中” */
  loadingText?: string
  /** 登录按钮文案；不传时显示“登录”，绑定扫码账号时显示“登录并绑定” */
  submitText?: string
  /** 是否禁用登录按钮，未同意协议时为 true */
  disabled?: boolean
  /** 父组件注入的提交动作 */
  onSubmit: (credential: LoginCredential) => Promise<void> | void
}>()

const { t } = useI18n()

/** 邮箱和手机号各自的字段文案 */
const copy = computed(() => props.identityType === IDENTITY_TYPE.EMAIL
  ? {
      target: t('auth.email'),
      targetPlaceholder: t('auth.emailPlaceholder'),
      targetRequired: t('auth.emailRequired'),
      targetAutocomplete: 'email',
      targetType: 'email',
      code: t('auth.emailCode'),
    }
  : {
      target: t('auth.phoneNumber'),
      targetPlaceholder: t('auth.phoneNumberPlaceholder'),
      targetRequired: t('auth.phoneRequired'),
      targetAutocomplete: 'tel',
      targetType: 'tel',
      code: t('auth.smsCode'),
    })

/** 点击获取验证码时地址为空或格式不对的提示，修改地址后清除 */
const sendError = ref('')

/** 手机号的国际区号，只在手机号登录时使用 */
const countryCode = ref(DEFAULT_PHONE_COUNTRY_CODE)

/** 随语言和登录方式变化的校验规则；手机号按所选区号校验格式 */
const codeLoginSchema = computed(() =>
  z.object({
    target: z.string().trim().min(1, copy.value.targetRequired).refine(
      value => props.identityType !== IDENTITY_TYPE.PHONE || isValidPhone(countryCode.value, value),
      t('phone.invalid'),
    ),
    code: z.string().trim().regex(VALIDATION_PATTERN.VERIFY_CODE, t('auth.codeInvalid')),
  }),
)

/**
 * 提交给后端的地址：手机号拼上区号，邮箱去掉首尾空格
 *
 * @param value 输入框中的地址
 * @returns 完整地址
 */
function toFullTarget(value: string): string {
  return props.identityType === IDENTITY_TYPE.PHONE
    ? composePhone(countryCode.value, value)
    : value.trim()
}

/** 地址和验证码的表单值、校验与提交处理 */
const form = useForm({
  defaultValues: { target: '', code: '' },
  // 首次提交前不打扰输入，提交后再按字段实时校验
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(codeLoginSchema),
  },
  onSubmit: async ({ value }) => {
    await props.onSubmit({
      identityType: props.identityType,
      account: toFullTarget(value.target),
      code: value.code.trim(),
    })
  },
})

/** 当前填写的地址 */
const target = useStore(form.store, state => state.values.target)

/** 带区号的完整地址，用来发送验证码、查找发送记录和倒计时 */
const fullTarget = computed(() => toFullTarget(target.value))

/** 距离可以重新发送的秒数 */
const resendSeconds = computed(() => props.code.resendSecondsOf(props.identityType, fullTarget.value))

/** 发往当前地址的发送提示，带掩码地址和有效期；没有发送过时为空 */
const sentHint = computed(() => {
  const result = props.code.findSent(props.identityType, fullTarget.value)?.result

  return result
    ? t('auth.codeSentHint', { target: result.maskedTarget, minutes: result.ttlMinutes })
    : ''
})

/** 获取验证码按钮的文案 */
const sendLabel = computed(() => {
  if (props.code.sending.value)
    return t('auth.sendingCode')
  return resendSeconds.value > 0
    ? t('auth.resendIn', { seconds: resendSeconds.value })
    : t('auth.sendCode')
})

/** 发送验证码；地址为空或手机号格式不对时只提示，不发请求 */
async function handleSendCode() {
  if (target.value.trim().length === 0) {
    sendError.value = copy.value.targetRequired
    return
  }
  if (props.identityType === IDENTITY_TYPE.PHONE && !isValidPhone(countryCode.value, target.value)) {
    sendError.value = t('phone.invalid')
    return
  }
  await props.code.send(props.identityType, fullTarget.value)
}

/**
 * 同步地址输入并清除发送前的空地址提示
 *
 * @param value 输入框的新值
 * @param handleChange 字段的更新方法
 */
function handleTargetChange(value: string | number, handleChange: (value: string) => void) {
  sendError.value = ''
  handleChange(String(value))
}

/**
 * 切换区号后清除发送前的提示，已提交过时按新区号重新校验号码
 *
 * @param value 选中的区号
 */
function handleCountryCodeChange(value: string) {
  countryCode.value = value
  sendError.value = ''
  void form.validateField('target', 'change')
}
</script>

<template>
  <form class="col gap-tight" @submit.prevent.stop="form.handleSubmit()">
    <form.Field name="target">
      <template #default="{ field }">
        <div class="col gap-tight">
          <Label :for="`login-${props.identityType}-target`">{{ copy.target }}</Label>
          <PhoneInput
            v-if="props.identityType === IDENTITY_TYPE.PHONE"
            :id="`login-${props.identityType}-target`"
            :name="field.name"
            size="md"
            :model-value="field.state.value"
            :country-code="countryCode"
            :placeholder="copy.targetPlaceholder"
            autocomplete="tel-national"
            @update:model-value="(v) => handleTargetChange(v, field.handleChange)"
            @update:country-code="handleCountryCodeChange"
            @blur="field.handleBlur"
          />
          <TextInput
            v-else
            :id="`login-${props.identityType}-target`"
            :name="field.name"
            size="md"
            :type="copy.targetType"
            :model-value="field.state.value"
            :placeholder="copy.targetPlaceholder"
            :autocomplete="copy.targetAutocomplete"
            @update:model-value="(v) => handleTargetChange(v, field.handleChange)"
            @blur="field.handleBlur"
          />
          <p class="min-h-4 truncate text-xs leading-tight text-destructive">
            {{ fieldErrors(field)[0] ?? sendError }}
          </p>
        </div>
      </template>
    </form.Field>

    <form.Field name="code">
      <template #default="{ field }">
        <div class="col gap-tight">
          <Label :for="`login-${props.identityType}-code`">{{ copy.code }}</Label>
          <div class="row gap-tight">
            <TextInput
              :id="`login-${props.identityType}-code`"
              :name="field.name"
              size="md"
              :clearable="false"
              :model-value="field.state.value"
              :placeholder="t('auth.codePlaceholder')"
              inputmode="numeric"
              :maxlength="VERIFY_CODE_LENGTH"
              autocomplete="one-time-code"
              @update:model-value="(v) => field.handleChange(String(v))"
              @blur="field.handleBlur"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="h-control-spacious w-28 shrink-0"
              :disabled="props.code.sending.value || resendSeconds > 0"
              @click="handleSendCode"
            >
              {{ sendLabel }}
            </Button>
          </div>
          <p v-if="fieldErrors(field)[0]" class="min-h-4 truncate text-xs leading-tight text-destructive">
            {{ fieldErrors(field)[0] }}
          </p>
          <p v-else class="min-h-4 truncate text-caption-muted leading-tight" :title="sentHint">
            {{ sentHint }}
          </p>
        </div>
      </template>
    </form.Field>

    <LoadingButton
      type="submit"
      class="h-control-prominent w-full"
      :loading="props.loading"
      :disabled="props.disabled"
    >
      {{ props.loading ? (props.loadingText ?? t('auth.logging')) : (props.submitText ?? t('auth.login')) }}
    </LoadingButton>
  </form>
</template>
