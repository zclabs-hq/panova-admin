<script setup lang="ts">
import type { UseProfileBasicCtx } from '../composables/useProfilePage'
import type { ProfileFormValues } from '../shared'
import { FormField } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { countProfileFormChanges, createDefaultProfileForm, pickProfileForm, profileFormSchema } from '../shared'
import ProfileSectionCard from './ProfileSectionCard.vue'

// 个人中心基本信息卡片：昵称、真实姓名和性别常驻编辑，底部保存栏提示未保存的改动
defineOptions({ name: 'ProfileBasicCard' })

const props = defineProps<Props>()

interface Props {
  /** 资料和保存状态 */
  ctx: UseProfileBasicCtx
}

const { t } = useI18n()

/** 操作入口按当前身份的权限码显示 */
const authStore = useAuthStore()

/** 性别选项的显示标签 */
const genderDict = useDict(DICT_TYPE.USER_GENDER)

/** 性别分段选项，值统一为数字 */
const genderOptions = computed(() => genderDict.options.value.map(option => ({
  value: Number(option.value),
  label: option.label,
})))

/** 根据当前用户资料生成表单初始值 */
function buildDefault(): ProfileFormValues {
  return props.ctx.user.value
    ? pickProfileForm(props.ctx.user.value)
    : createDefaultProfileForm()
}

/** 表单字段的稳定 ID */
const formId = useId()

/** 用户基本信息的本地草稿 */
const form = useForm({
  defaultValues: buildDefault(),
  validators: { onSubmit: profileFormSchema },
  onSubmit: ({ value }) => props.ctx.handleSave(value),
})

// 资料保存成功或在别处更新后，用最新资料重置草稿
watch(() => props.ctx.user.value, () => form.reset(buildDefault()))

/** 当前草稿值 */
const formValues = form.useStore(state => state.values)

/** 与已保存资料不同的字段数 */
const changeCount = computed(() => countProfileFormChanges(formValues.value, props.ctx.user.value))

/** 保存栏的提示 */
const saveHint = computed(() => changeCount.value > 0
  ? t('page.profile.basic.unsavedCount', { count: changeCount.value })
  : t('page.profile.basic.noChanges'))

/** 放弃修改，恢复到已保存的资料 */
function handleCancelRequest() {
  form.reset(buildDefault())
}

defineExpose({
  isDirty: computed(() => changeCount.value > 0),
  requestCancel: handleCancelRequest,
})
</script>

<template>
  <!-- 基本信息：三个字段一行排开，窄屏自动换行；保存栏只在有改动时可用 -->
  <ProfileSectionCard
    :title="t('page.profile.baseTitle')"
    :description="t('page.profile.baseDesc')"
  >
    <div :id="formId" class="grid grid-cols-1 gap-base py-tight sm:grid-cols-2 xl:grid-cols-3">
      <form.Field name="nickname">
        <template #default="{ field }">
          <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.nickname')">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('page.profile.basic.notFilled')"
              @update:model-value="(v) => field.handleChange(String(v))"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="realName">
        <template #default="{ field }">
          <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.realName')">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('page.profile.basic.notFilled')"
              @update:model-value="(v) => field.handleChange(String(v))"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="gender">
        <template #default="{ field }">
          <FormField :id="`${formId}-${field.name}`" :label="t('fields.gender')">
            <SegmentedButtonGroup
              class="self-start"
              :options="genderOptions"
              :model-value="field.state.value"
              @update:model-value="(v) => field.handleChange(Number(v))"
            />
          </FormField>
        </template>
      </form.Field>
    </div>

    <div class="row flex-wrap justify-end gap-x-base gap-y-tight pt-tight">
      <span class="text-caption-muted">{{ saveHint }}</span>
      <LoadingButton
        v-if="authStore.hasPerm('sys:user:me:profile')"
        type="button"
        size="sm"
        :loading="props.ctx.submitting.value"
        :disabled="changeCount === 0"
        @click="form.handleSubmit()"
      >
        {{ t('common.save') }}
      </LoadingButton>
    </div>
  </ProfileSectionCard>
</template>
