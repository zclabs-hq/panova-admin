<script setup lang="ts">
import { OVERLAY_FOOTER_CLASS, OVERLAY_HEADER_CLASS, OVERLAY_MAX_HEIGHT_CLASS, PasswordChangeFields, usePasswordChangeForm } from '@panova/framework/components/form'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { fetchUpdateCurrentUserPassword } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@panova/ui/components/ui/dialog'
import { cn } from '@panova/ui/lib/cn'
import { toast } from '@panova/ui/lib/toast'
import { useMutation } from '@tanstack/vue-query'
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 密码已过期时的强制改密弹层，改密成功前不能关闭；每次打开都重新挂载，不保留上一次输入
defineOptions({ name: 'PasswordExpiryDialog' })

const { t } = useI18n()

/** 当前用户和密码安全状态 */
const authStore = useAuthStore()

/** 改密成功后直接清掉本地的过期状态，弹层无需再等一次 /me/context */
const mutation = useMutation({
  mutationFn: fetchUpdateCurrentUserPassword,
  onSuccess: () => {
    authStore.clearPasswordExpiry()
    toast.success(t('password.saveSuccess'))
  },
})

/** 和个人中心改密共用同一套默认值、规则和校验时机 */
const { form } = usePasswordChangeForm({
  onSubmit: value => mutation.mutate(value),
})

/** 给错误字段定位提供稳定的表单作用域 */
const formId = useId()

/**
 * 提交改密表单后定位首个无效字段
 */
async function handleSubmit() {
  await form.handleSubmit()
  await focusFirstInvalidField(formId)
}
</script>

<template>
  <Dialog :open="authStore.mustChangePassword">
    <DialogContent
      :id="formId"
      :show-close-button="false"
      :class="cn('col gap-0 overflow-hidden p-0 sm:max-w-md', OVERLAY_MAX_HEIGHT_CLASS)"
      @escape-key-down.prevent
      @pointer-down-outside.prevent
      @interact-outside.prevent
    >
      <DialogHeader :class="OVERLAY_HEADER_CLASS">
        <DialogTitle class="text-lg leading-snug">
          {{ t('password.expiredTitle') }}
        </DialogTitle>
        <DialogDescription>{{ t('password.expiredDesc') }}</DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto p-base">
        <PasswordChangeFields :form="form" :form-id="formId" />
      </div>

      <DialogFooter :class="OVERLAY_FOOTER_CLASS">
        <LoadingButton size="sm" :loading="mutation.isPending.value" @click="handleSubmit">
          {{ t('password.expiredSubmit') }}
        </LoadingButton>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
