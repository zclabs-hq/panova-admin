<script setup lang="ts">
import type { PasswordChangeFormApi } from '../usePasswordChangeForm'
import { fieldErrors } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { useI18n } from 'vue-i18n'
import { usePasswordFormSchema } from '../composables/usePasswordFormSchema'
import FormField from './FormField.vue'

// 改密的三个密码字段：当前密码、新密码和确认密码，新密码下方提示当前的密码规则
defineOptions({ name: 'PasswordChangeFields' })

const props = defineProps<{
  /** `usePasswordChangeForm` 创建的改密表单 */
  form: PasswordChangeFormApi
  /** 外层表单作用域的 DOM ID，字段 ID 以它为前缀，定位首个错误字段时在它里面查找 */
  formId: string
}>()

const { t } = useI18n()

/** 新密码下方的规则提示 */
const { passwordHint } = usePasswordFormSchema()

/** 父组件创建的改密表单 */
const form = props.form
</script>

<template>
  <div class="col gap-base">
    <form.Field name="oldPassword">
      <template #default="{ field }">
        <FormField
          :id="`${props.formId}-${field.name}`"
          v-slot="{ control }"
          :label="t('fields.oldPassword')"
          required
          :errors="fieldErrors(field)"
        >
          <TextInput
            v-bind="control"
            type="password"
            autocomplete="current-password"
            :model-value="field.state.value"
            :placeholder="t('fields.inputPlaceholder', { label: t('fields.oldPassword') })"
            :aria-invalid="field.state.meta.errors.length > 0 ? true : undefined"
            @update:model-value="(v) => field.handleChange(String(v))"
            @blur="field.handleBlur"
          />
        </FormField>
      </template>
    </form.Field>

    <form.Field name="newPassword">
      <template #default="{ field }">
        <FormField
          :id="`${props.formId}-${field.name}`"
          v-slot="{ control }"
          :label="t('fields.newPassword')"
          required
          :errors="fieldErrors(field)"
          :hint="passwordHint"
        >
          <TextInput
            v-bind="control"
            type="password"
            autocomplete="new-password"
            :model-value="field.state.value"
            :placeholder="t('fields.inputPlaceholder', { label: t('fields.newPassword') })"
            :aria-invalid="field.state.meta.errors.length > 0 ? true : undefined"
            @update:model-value="(v) => field.handleChange(String(v))"
            @blur="field.handleBlur"
          />
        </FormField>
      </template>
    </form.Field>

    <form.Field name="confirmPassword">
      <template #default="{ field }">
        <FormField
          :id="`${props.formId}-${field.name}`"
          v-slot="{ control }"
          :label="t('fields.confirmPassword')"
          required
          :errors="fieldErrors(field)"
        >
          <TextInput
            v-bind="control"
            type="password"
            autocomplete="new-password"
            :model-value="field.state.value"
            :placeholder="t('fields.inputPlaceholder', { label: t('fields.confirmPassword') })"
            :aria-invalid="field.state.meta.errors.length > 0 ? true : undefined"
            @update:model-value="(v) => field.handleChange(String(v))"
            @blur="field.handleBlur"
          />
        </FormField>
      </template>
    </form.Field>
  </div>
</template>
