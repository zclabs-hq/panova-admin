<script setup lang="ts">
import type { UseProfilePasswordCtx } from '../composables/useProfilePage'
import { createDefaultPasswordForm, FormDialog, PasswordChangeFields, usePasswordChangeForm } from '@panova/framework/components/form'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 个人中心修改密码弹窗：校验当前密码和新密码规则后提交
defineOptions({ name: 'ProfilePasswordDialog' })

const props = defineProps<Props>()

interface Props {
  /** 修改密码的开关、提交状态和保存方法 */
  ctx: UseProfilePasswordCtx
}

const { t } = useI18n()

/** 密码字段和错误焦点的稳定 ID */
const formId = useId()

/** 修改密码的本地草稿与校验 */
const { form } = usePasswordChangeForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  onSubmit: value => props.ctx.handleSave(value),
})

// 每次打开都从空白表单开始，避免残留上次输入的密码
watch(() => props.ctx.open.value, (open) => {
  if (open)
    form.reset(createDefaultPasswordForm())
})

/**
 * 关闭弹窗时一并清空密码
 *
 * @param open 弹窗的新状态
 */
function handleOpenChange(open: boolean) {
  if (open)
    return
  form.reset(createDefaultPasswordForm())
  props.ctx.handleCloseDialog()
}
</script>

<template>
  <FormDialog
    :open="props.ctx.open.value"
    :title="t('page.profile.changePassword')"
    :loading="props.ctx.submitting.value"
    :content-id="formId"
    width="sm"
    @update:open="handleOpenChange"
    @cancel="handleOpenChange(false)"
    @submit="form.handleSubmit()"
  >
    <PasswordChangeFields :form="form" :form-id="formId" />
  </FormDialog>
</template>
