<script setup lang="ts">
import type { FormAction } from '@panova/framework/composables/table-page'
import type { SysUserRow, TenantResult } from '@panova/framework/service/api'
import type { SelectOption, SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import type { UseTenantOwnerOptionsReturn } from '../composables/useTenantOwnerOptions'
import type { UseTenantPlanOptionsReturn } from '../composables/useTenantPlanOptions'
import type { UseTenantStorageOptionsReturn } from '../composables/useTenantStorageOptions'
import type { TenantFormValue } from '../shared'
import { FormDatePicker, FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { dayjs, DEFAULT_DATE_FORMAT } from '@panova/framework/lib/dayjs'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { BUSINESS_DATE_ZONE } from '@panova/framework/lib/time-zone'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { NoticeBar } from '@panova/ui/components/ui-ext/notice-bar'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { getUserDisplayName } from '@panova/utils/display'
import { isPresent } from '@panova/utils/value'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTenantFormSchemas } from '../form/schema'
import {
  defaultTenantForm,
  pickTenantForm,
} from '../shared'

// 租户新增编辑抽屉：填基本信息、指定初始管理员和订阅套餐
defineOptions({ name: 'TenantOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 租户创建与编辑弹层的状态和提交入口 */
  form: FormAction<TenantResult, TenantFormValue>
  /** 初始管理员候选和远程搜索，由租户页创建 */
  owner: UseTenantOwnerOptionsReturn
  /** 可选的文件存储，由租户页创建 */
  storage: UseTenantStorageOptionsReturn
  /** 可选的订阅套餐，由租户页创建 */
  plan: UseTenantPlanOptionsReturn
}

const { t } = useI18n()

/** 租户创建和更新的响应式校验规则 */
const schemas = useTenantFormSchemas()

/** 初始管理员候选与远程搜索状态 */
const {
  ownerOptions,
  selectedOwner,
  queryingOwner,
  handleOwnerSearch,
  resetOwnerOptions,
} = props.owner

/** 当前表单是否处于编辑模式 */
const isEdit = computed(() => props.form.mode.value === 'edit')

/** 根据新增或编辑模式生成租户表单的初始值 */
function buildDefault() {
  return isEdit.value && props.form.row.value
    ? pickTenantForm(props.form.row.value)
    : defaultTenantForm()
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 租户新建和编辑共用的提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(() => (isEdit.value ? schemas.updateSchema.value : schemas.createSchema.value)),
  },
  onSubmit: ({ value }) => props.form.handleSubmit(value),
})

/** 表单当前选择的套餐 */
const planId = form.useStore(state => state.values.planId)

/** 可选套餐，包含租户已使用的停用套餐 */
const planOptions = props.plan.options

/** 编辑时是否更换了套餐 */
const changedPlan = computed(() => isEdit.value && props.form.row.value?.planId !== planId.value)

/** 换套餐时保留的单独额度数量 */
const overrideCount = computed(() => Object.keys(props.form.row.value?.quotaOverrides ?? {}).length)

/**
 * 新建时按套餐有效天数预填到期日，管理员仍可修改；编辑时保留原日期
 * @param id 新选择的套餐 ID
 */
function handlePlanChange(id: string) {
  form.setFieldValue('planId', id)
  if (isEdit.value)
    return

  const days = props.plan.findDefaultDays(id)

  form.setFieldValue('expiredDate', days
    ? dayjs().tz(BUSINESS_DATE_ZONE).add(days - 1, 'day').format(DEFAULT_DATE_FORMAT)
    : '')
}

watch(() => props.form.open.value, (open) => {
  if (!open)
    return

  // 每次打开都重置表单；新增时加载启用账号，供选择初始管理员
  form.reset(buildDefault())
  resetOwnerOptions(!isEdit.value)
})

/** 弹层关闭时同步结束编辑状态 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v)
      props.form.handleCloseSheet()
  },
})

/** 根据模式选择新建或编辑标题 */
const title = computed(() =>
  isEdit.value
    ? t('page.system.tenant.editTitle')
    : t('page.system.tenant.createTitle'),
)

interface OwnerSelectOption extends SelectOption {
  user: SysUserRow
}

/** 保留当前已选管理员的候选列表 */
const ownerSelectOptions = computed<OwnerSelectOption[]>(() => {
  const mapped = ownerOptions.value.map(toOwnerOption)

  // 当前已选管理员，不因新一页搜索结果丢失
  const current = selectedOwner.value

  if (current != null && !mapped.some(item => item.value === current.id)) {
    return [
      toOwnerOption(current),
      ...mapped,
    ]
  }
  return mapped
})

/**
 * 把启用账号适配为负责人选项，并保留完整用户对象供回写
 *
 * @param user 候选或已选负责人
 * @returns 带 searchText 的扩展选项
 */
function toOwnerOption(user: SysUserRow): OwnerSelectOption {
  return {
    label: getOwnerLabel(user),
    value: user.id,
    searchText: `${user.realName ?? ''} ${user.account}`,
    user,
  }
}

/**
 * 生成租户负责人选择器中展示的用户名称和账号文本
 * @param user 候选或已选管理员用户
 */
function getOwnerLabel(user: SysUserRow): string {
  return user.realName && user.realName.length > 0
    ? `${user.realName} / ${user.account}`
    : user.account
}

/**
 * 把选中的用户 id 映射回用户对象，并写入表单字段
 *
 * @param value OptionSelect 回写的用户 id 或空值
 * @param onChange 表单字段回写
 */
function handleOwnerSelect(
  value: Nullish<SelectOptionValue | ''>,
  onChange: (next: string) => void,
) {
  if (!isPresent(value)) {
    selectedOwner.value = null
    onChange('')
    return
  }

  const option = ownerSelectOptions.value.find(item => item.value === String(value))

  if (option == null) {
    return
  }
  selectedOwner.value = option.user
  onChange(option.user.id)
}
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="props.form.submitting.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：名称、编码、全称、初始管理员、描述 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.name')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="!isEdit" name="code">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.code')"
                :hint="t('page.system.tenant.codeAutoGenerateHint')"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.code') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <FormField
            v-else
            v-slot="{ control }"
            :label="t('fields.code')"
          >
            <TextInput
              v-bind="control"
              :model-value="props.form.row.value?.code ?? ''"
              disabled
              :clearable="false"
            />
          </FormField>

          <form.Field name="fullName">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :class="isEdit ? 'md:col-span-2' : undefined"
                :label="t('fields.fullName')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.fullName') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="!isEdit" name="ownerUserId">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.tenant.ownerUser')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="ownerSelectOptions"
                  search-mode="remote"
                  :loading="queryingOwner"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.tenant.ownerUser') })"
                  :search-placeholder="t('page.system.tenant.ownerSearchPlaceholder')"
                  content-class="w-80"
                  @search="handleOwnerSearch"
                  @update:model-value="value => handleOwnerSelect(value, field.handleChange)"
                >
                  <template #option="{ option }">
                    <span class="row min-w-0 flex-1 gap-tight">
                      <span class="min-w-0 flex-1 truncate">{{ getUserDisplayName(option.user) }}</span>
                      <span
                        v-if="getUserDisplayName(option.user) !== option.user.account"
                        class="max-w-1/2 shrink-0 truncate font-mono text-caption-muted"
                      >{{ option.user.account }}</span>
                    </span>
                  </template>
                  <template #empty>
                    {{ t('common.empty') }}
                  </template>
                </OptionSelect>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="description">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('fields.description')"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.description') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 订阅信息：套餐和到期时间 -->
      <FormSection :title="t('page.system.tenant.subscription')">
        <FormGrid>
          <form.Field name="planId">
            <template #default="{ field }">
              <FormField :id="`${formId}-plan`" v-slot="{ control }" :label="t('tenantPlan.choose')" :errors="fieldErrors(field)" required>
                <OptionSelect
                  v-bind="control" :model-value="field.state.value" :options="planOptions"
                  :loading="props.plan.loading.value" @update:model-value="value => handlePlanChange(String(value ?? ''))"
                />
                <p v-if="!props.plan.loading.value && planOptions.length === 0" class="text-description-muted">
                  {{ t('tenantPlan.noPlans') }}
                </p>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="expiredDate">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.tenant.expiredAt')"
                :hint="t('page.system.tenant.expiredAtHint')"
                :errors="fieldErrors(field)"
              >
                <FormDatePicker
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.selectPlaceholder', { label: t('page.system.tenant.expiredAt') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="fileStorageCode">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.tenant.fileStorage')"
                :hint="t('page.system.tenant.fileStorageHint')"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="props.storage.options(field.state.value)"
                  :loading="props.storage.loading.value"
                  show-all
                  :all-label="t('fileStorage.useDefault')"
                  class="w-full"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
        <NoticeBar v-if="changedPlan && overrideCount > 0" as="p" role="status" tone="warning">
          {{ t('tenantPlan.changeHint', { count: overrideCount }) }}
        </NoticeBar>
      </FormSection>
    </div>
  </FormSheet>
</template>
