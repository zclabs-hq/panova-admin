<script setup lang="ts">
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import type { UserBasicFormApi } from '../composables/useUserBasicForm'
import type { UseUserIdentitiesReturn } from '@/views/(shared)/system/user'
import { FormField, FormGrid, FormSection, StatusSwitch } from '@panova/framework/components/form'
import { IDENTITY_TYPE } from '@panova/framework/enums'
import { fieldErrors } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { UserIdentityState } from '@/views/(shared)/system/user'

// 用户基础信息表单区
defineOptions({ name: 'UserBasicForm' })

const props = withDefaults(defineProps<Props>(), {
  isEdit: false,
  contentClass: 'col gap-loose',
  identities: null,
})

interface Props {
  /** 用户基本资料表单的字段绑定与校验能力 */
  form: UserBasicFormApi
  /** 性别字段的选择器选项 */
  genderOptions: SelectOption[]
  /** 是否处于编辑已有用户模式 */
  isEdit?: boolean
  /** 表单内容区域追加的布局样式 */
  contentClass?: string
  /** 编辑已有用户时邮箱、手机号的验证状态和解除流程 */
  identities?: Nullable<UseUserIdentitiesReturn>
}

const { t } = useI18n()

/** 父组件提供的表单状态 */
const form = props.form

/** 表单字段关联的稳定 ID */
const formId = useId()
</script>

<template>
  <!-- 用户资料表单：账号、基本信息、联系方式，新增时才露密码和状态 -->
  <div :class="props.contentClass">
    <!-- 账号：登录账号与启用状态（编辑态账号不可改，状态挪到抽屉顶部） -->
    <FormSection :title="t('form.section.account')">
      <FormGrid>
        <form.Field name="account">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              :label="t('fields.account')"
              required
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                :model-value="field.state.value"
                :placeholder="t('fields.inputPlaceholder', { label: t('fields.account') })"
                :disabled="props.isEdit"
                @update:model-value="(v) => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field v-if="!props.isEdit" name="status">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
              <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
            </FormField>
          </template>
        </form.Field>
      </FormGrid>
    </FormSection>

    <FormSection :title="t('form.section.basic')">
      <FormGrid>
        <form.Field name="realName">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              :label="t('fields.realName')"
              required
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                :model-value="field.state.value"
                :placeholder="t('fields.inputPlaceholder', { label: t('fields.realName') })"
                @update:model-value="(v) => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field name="nickname">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              :label="t('fields.nickname')"
              required
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                :model-value="field.state.value"
                :placeholder="t('fields.inputPlaceholder', { label: t('fields.nickname') })"
                @update:model-value="(v) => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field name="gender">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.gender')">
              <OptionSelect
                v-bind="control"
                :model-value="field.state.value"
                :options="props.genderOptions"
                search-mode="none"
                @update:model-value="(v) => field.handleChange(Number(v))"
              />
            </FormField>
          </template>
        </form.Field>
      </FormGrid>
    </FormSection>

    <!-- 联系方式：管理员录入的都是未验证，编辑时标签右侧显示验证状态 -->
    <FormSection :title="t('form.section.contact')" :description="t('page.system.user.identity.contactDesc')">
      <FormGrid>
        <form.Field name="phone">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              :label="t('fields.phone')"
              :errors="fieldErrors(field)"
              :hint="props.identities?.verifiedHint(IDENTITY_TYPE.PHONE) ?? ''"
            >
              <template v-if="props.identities" #after-label>
                <UserIdentityState identity-type="PHONE" :identities="props.identities" />
              </template>
              <template #default="{ control }">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.phone') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </template>
            </FormField>
          </template>
        </form.Field>

        <form.Field name="email">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              :label="t('fields.email')"
              required
              :errors="fieldErrors(field)"
              :hint="props.identities?.verifiedHint(IDENTITY_TYPE.EMAIL) ?? ''"
            >
              <template v-if="props.identities" #after-label>
                <UserIdentityState identity-type="EMAIL" :identities="props.identities" />
              </template>
              <template #default="{ control }">
                <TextInput
                  v-bind="control"
                  type="email"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.email') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </template>
            </FormField>
          </template>
        </form.Field>
      </FormGrid>
    </FormSection>
  </div>
</template>
