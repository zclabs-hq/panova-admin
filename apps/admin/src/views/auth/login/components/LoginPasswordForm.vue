<script setup lang="ts">
import type { LoginCredential } from '@panova/framework/stores/auth'
import { Eye, EyeOff } from '@lucide/vue'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { fieldErrors, toDynamicSchema } from '@panova/framework/lib/form'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Label } from '@panova/ui/components/ui/label'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'

// 账号密码登录表单：账号、密码和登录按钮
defineOptions({ name: 'LoginPasswordForm' })

const props = defineProps<{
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

/** 密码明文显示状态与切换入口 */
const { state: showPassword, toggle: togglePasswordVisible } = useBoolean()

/** 切换密码输入框的明文/密文展示 */
function handleTogglePasswordVisible() {
  togglePasswordVisible()
}

/** 随语言变化的登录表单校验规则 */
const loginSchema = computed(() =>
  z.object({
    account: z.string().trim().min(1, t('auth.accountRequired')),
    password: z.string().trim().min(1, t('auth.passwordRequired')),
  }),
)

/** 登录表单值、校验与提交处理 */
const form = useForm({
  defaultValues: {
    account: import.meta.env.DEV
      ? 'admin'
      : '',
    password: import.meta.env.DEV
      ? 'Admin@123456'
      : '',
  },
  // 首次提交前不打扰输入，提交后再按字段实时校验
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(loginSchema),
  },
  onSubmit: async ({ value }) => {
    await props.onSubmit({
      identityType: IDENTITY_TYPE.ACCOUNT,
      account: value.account.trim(),
      password: value.password.trim(),
    })
  },
})
</script>

<template>
  <form class="col gap-tight" @submit.prevent.stop="form.handleSubmit()">
    <form.Field name="account">
      <template #default="{ field }">
        <div class="col gap-tight">
          <Label :for="field.name">{{ t('auth.account') }}</Label>
          <TextInput
            :id="field.name"
            :name="field.name"
            size="md"
            :model-value="field.state.value"
            :placeholder="t('auth.accountPlaceholder')"
            autocomplete="username"
            @update:model-value="(v) => field.handleChange(String(v))"
            @blur="field.handleBlur"
          />
          <p class="min-h-4 truncate text-xs leading-tight text-destructive">
            {{ fieldErrors(field)[0] }}
          </p>
        </div>
      </template>
    </form.Field>

    <form.Field name="password">
      <template #default="{ field }">
        <div class="col gap-tight">
          <Label :for="field.name">{{ t('auth.password') }}</Label>
          <TextInput
            :id="field.name"
            :name="field.name"
            size="md"
            :clearable="false"
            :type="showPassword ? 'text' : 'password'"
            :model-value="field.state.value"
            :placeholder="t('auth.passwordPlaceholder')"
            autocomplete="current-password"
            @update:model-value="(v) => field.handleChange(String(v))"
            @blur="field.handleBlur"
          >
            <template #suffix>
              <ActionIconButton
                :label="showPassword ? t('password.hidePassword') : t('password.showPassword')"
                :tight="false"
                :tooltip="false"
                class="text-muted-foreground hover:bg-transparent hover:text-foreground"
                @click="handleTogglePasswordVisible"
              >
                <Eye v-if="!showPassword" aria-hidden="true" />
                <EyeOff v-else aria-hidden="true" />
              </ActionIconButton>
            </template>
          </TextInput>
          <p class="min-h-4 truncate text-xs leading-tight text-destructive">
            {{ fieldErrors(field)[0] }}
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
