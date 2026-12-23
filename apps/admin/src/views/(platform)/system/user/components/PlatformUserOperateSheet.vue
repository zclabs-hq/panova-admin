<script setup lang="ts">
import type { UseUserPageReturn } from '../composables/useUserPage'
import type { PlatformUserFormValues } from '../shared/user-form'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, IDENTITY_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { getUserDisplayName } from '@panova/utils/display'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UserIdentityState } from '@/views/(shared)/system/user'
import { usePlatformUserFormSchema } from '../form/schema'
import {
  createDefaultPlatformUserForm,
  pickPlatformUserForm,
} from '../shared/user-form'

// 平台用户新增与资料编辑表单
defineOptions({ name: 'PlatformUserOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 用户列表页的编辑弹层状态与提交操作 */
  ctx: UseUserPageReturn
}

const { t } = useI18n()

/** 用户性别的字典选项 */
const genderDict = useDict(DICT_TYPE.USER_GENDER)

/** 当前表单是否编辑已有用户 */
const isEdit = computed(() => props.ctx.form.mode.value === 'edit')

/** 新建与编辑共用的响应式校验规则 */
const formSchema = usePlatformUserFormSchema({ isEdit })

/** 根据编辑模式选择表单标题 */
const title = computed(() =>
  isEdit.value
    ? t('page.system.user.editTitle')
    : t('page.system.user.createTitle'),
)

/** 编辑态显示用户名称，新增态提示填写资料并分配初始角色 */
const description = computed(() =>
  isEdit.value
    ? getUserDisplayName(props.ctx.form.row.value)
    : t('page.system.user.platformSheetDesc'),
)

/** 关闭抽屉时同步结束编辑状态 */
const sheetOpen = computed({
  get: () => props.ctx.form.open.value,
  set: (value) => {
    if (!value) {
      props.ctx.form.handleCloseSheet()
    }
  },
})

/**
 * 按新增或编辑模式生成表单默认值
 */
function buildDefault(): PlatformUserFormValues {
  return isEdit.value && props.ctx.form.row.value
    ? pickPlatformUserForm(props.ctx.form.row.value)
    : createDefaultPlatformUserForm()
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 用户资料的创建和更新表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  // 首次提交前不打扰输入，提交后再按字段实时校验
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(formSchema),
  },
  onSubmit: ({ value }) => {
    void props.ctx.form.handleSubmit(value)
  },
})

/** 当前资料与打开时的值是否不同 */
const dirty = form.useStore(state => !state.isDefaultValue)

watch(props.ctx.form.open, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})
</script>

<template>
  <!-- 初始密码由后端随机生成，创建成功后只显示一次 -->
  <FormSheet
    v-model:open="sheetOpen"
    :content-id="formId"
    :title="title"
    :description="description"
    :loading="props.ctx.form.submitting.value"
    :dirty="dirty"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 账号信息：账号与启用状态 -->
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
                  :disabled="isEdit"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.account') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(value) => field.handleChange(value)"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 基础信息：姓名、昵称、性别；新增时一并分配平台角色 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="realName">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.realName')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.realName') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="nickname">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.nickname')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.nickname') })"
                  @update:model-value="(value) => field.handleChange(String(value))"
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
                  :options="genderDict.options.value"
                  search-mode="none"
                  @update:model-value="(value) => field.handleChange(Number(value))"
                />
              </FormField>
            </template>
          </form.Field>

          <!-- 分配角色：仅新增时出现且必填 -->
          <form.Field v-if="!isEdit" name="roleIds">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.user.platformRoleSection')"
                required
                :errors="fieldErrors(field)"
                :hint="t('page.system.user.platformRoleCreateHint')"
              >
                <OptionSelect
                  v-bind="control"
                  :multiple="true"
                  :model-value="field.state.value"
                  :options="props.ctx.roleOptions.options.value"
                  clearable
                  :loading="props.ctx.roleOptions.loading.value"
                  :placeholder="t('page.system.user.platformRolePlaceholder')"
                  :search-placeholder="t('page.system.user.platformRoleSearchPlaceholder')"
                  @update:model-value="(values) => field.handleChange(Array.isArray(values) ? values.map(String) : [])"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 联系信息：手机号、邮箱；管理员录入的都是未验证，编辑时标签右侧显示验证状态 -->
      <FormSection :title="t('form.section.contact')" :description="t('page.system.user.identity.contactDesc')">
        <FormGrid>
          <form.Field name="phone">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                :label="t('fields.phone')"
                :errors="fieldErrors(field)"
                :hint="props.ctx.identities.verifiedHint(IDENTITY_TYPE.PHONE)"
              >
                <template v-if="isEdit" #after-label>
                  <UserIdentityState :identity-type="IDENTITY_TYPE.PHONE" :identities="props.ctx.identities" />
                </template>
                <template #default="{ control }">
                  <TextInput
                    v-bind="control"
                    :model-value="field.state.value"
                    :placeholder="t('fields.inputPlaceholder', { label: t('fields.phone') })"
                    @update:model-value="(value) => field.handleChange(String(value))"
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
                :errors="fieldErrors(field)"
                :hint="props.ctx.identities.verifiedHint(IDENTITY_TYPE.EMAIL)"
              >
                <template v-if="isEdit" #after-label>
                  <UserIdentityState :identity-type="IDENTITY_TYPE.EMAIL" :identities="props.ctx.identities" />
                </template>
                <template #default="{ control }">
                  <TextInput
                    v-bind="control"
                    type="email"
                    :model-value="field.state.value"
                    :placeholder="t('fields.inputPlaceholder', { label: t('fields.email') })"
                    @update:model-value="(value) => field.handleChange(String(value))"
                    @blur="field.handleBlur"
                  />
                </template>
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
