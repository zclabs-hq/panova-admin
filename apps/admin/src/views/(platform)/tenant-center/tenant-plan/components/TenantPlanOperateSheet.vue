<script setup lang="ts">
import type { UseTenantPlanPageReturn } from '../composables/useTenantPlanPage'
import { FormField, FormGrid, FormSection, FormSheet, LabeledCheckbox, StatusSwitch } from '@panova/framework/components/form'
import { TenantQuotaFields } from '@panova/framework/components/tenant-quota'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup, InputGroupAddon } from '@panova/ui/components/ui/input-group'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildAssignableTree, buildTenantModuleIndex, normalizeSelection, useTenantMenuSelection } from '@/views/(platform)/tenant-center/tenant'
import { useTenantPlanSchema } from '../form/schema'
import { DEFAULT_PLAN_DAYS, defaultTenantPlanForm, pickTenantPlanForm } from '../shared'
import TenantPlanMenuTree from './TenantPlanMenuTree.vue'

// 套餐编辑：左侧资料、有效期和额度，右侧开通菜单，一次保存
defineOptions({ name: 'TenantPlanOperateSheet' })

const props = defineProps<{
  /** 套餐编辑和菜单读取上下文 */
  ctx: UseTenantPlanPageReturn
}>()

const { t } = useI18n()

/** 表单字段与校验焦点的作用域 */
const id = useId()

/** 带本地化提示的校验规则 */
const schema = useTenantPlanSchema()

/** 列表页的表单抽屉生命周期 */
const formAction = props.ctx.page.form

/** 可分配菜单查询 */
const menus = props.ctx.menus

/** 菜单还在读取或读取失败时不能保存，避免把模板清空 */
const menusReady = computed(() => menus.isSuccess.value && !menus.isFetching.value)

/** 可分配菜单树，保存时据此整理菜单 */
const assignableTree = computed(() => buildAssignableTree(menus.data.value ?? []))

/** 资料、额度和菜单共用的表单 */
const form = useForm({
  defaultValues: defaultTenantPlanForm(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmitInvalid: () => { void focusFirstInvalidField(id) },
  onSubmit: ({ value }) => {
    if (!menusReady.value)
      return
    return formAction.handleSubmit({
      ...value,
      menuIds: [
        ...normalizeSelection(new Set(value.menuIds), buildTenantModuleIndex(assignableTree.value)),
      ],
    })
  },
})

/** 当前草稿 */
const values = form.useStore(state => state.values)

/** 菜单勾选写回表单草稿 */
const menu = useTenantMenuSelection({
  tree: () => assignableTree.value,
  selection: () => new Set(values.value.menuIds),
  setSelection: next => form.setFieldValue('menuIds', [...next]),
  loading: () => menus.isFetching.value,
  firstLoading: () => menus.isPending.value,
})

/** 已删除或不再可分配的菜单 */
const invalidMenuCount = computed(() => menusReady.value
  ? values.value.menuIds.filter(menuId => !menu.index.value.assignableIds.has(menuId)).length
  : 0)

watch(formAction.open, (isOpen) => {
  if (isOpen) {
    form.reset(formAction.row.value
      ? pickTenantPlanForm(formAction.row.value)
      : defaultTenantPlanForm())
  }
})

/** 关闭时交回表单抽屉上下文 */
const open = computed({
  get: () => formAction.open.value,
  set: (value) => {
    if (!value)
      formAction.handleCloseSheet()
  },
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="id"
    :title="formAction.mode.value === 'create' ? t('tenantPlan.create') : t('tenantPlan.edit')"
    :loading="formAction.submitting.value"
    :ok-text="t('common.save')"
    :ok-disabled="!menusReady"
    width="xl"
    content-class="p-0 lg:overflow-hidden"
    @submit="form.handleSubmit()"
  >
    <template v-if="formAction.row.value" #after-title>
      <span class="text-caption-muted">{{ formAction.row.value.code }}</span>
    </template>

    <div class="col lg:grid lg:h-full lg:grid-cols-5">
      <div class="col gap-loose p-base lg:col-span-2 lg:min-h-0 lg:overflow-y-auto lg:border-r">
        <FormSection :title="t('tenantPlan.profile')">
          <FormGrid>
            <form.Field name="name">
              <template #default="{ field }">
                <FormField :id="`${id}-name`" v-slot="{ control }" :label="t('fields.name')" :errors="fieldErrors(field)" required>
                  <TextInput v-bind="control" :model-value="field.state.value" :maxlength="64" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="code">
              <template #default="{ field }">
                <FormField :id="`${id}-code`" v-slot="{ control }" :label="t('fields.code')" :errors="fieldErrors(field)" required>
                  <TextInput v-bind="control" :model-value="field.state.value" :maxlength="64" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="description">
              <template #default="{ field }">
                <FormField :id="`${id}-description`" v-slot="{ control }" :label="t('fields.description')" :errors="fieldErrors(field)" class="md:col-span-2">
                  <Textarea v-bind="control" :model-value="field.state.value" :maxlength="256" :rows="2" class="resize-y text-sm" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="sort">
              <template #default="{ field }">
                <FormField :id="`${id}-sort`" v-slot="{ control }" :label="t('fields.sort')" :errors="fieldErrors(field)">
                  <TextInput v-bind="control" type="number" :clearable="false" :model-value="field.state.value" @update:model-value="value => field.handleChange(Number(value))" @blur="field.handleBlur" />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="status">
              <template #default="{ field }">
                <FormField :id="`${id}-status`" v-slot="{ control }" :label="t('common.status')">
                  <div class="row h-control">
                    <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="field.handleChange" />
                  </div>
                </FormField>
              </template>
            </form.Field>
          </FormGrid>
        </FormSection>

        <FormSection :title="t('tenantPlan.validity')">
          <FormGrid>
            <form.Field name="defaultDays">
              <template #default="{ field }">
                <FormField :id="`${id}-defaultDays`" v-slot="{ control }" :label="t('tenantPlan.defaultDays')" :errors="fieldErrors(field)">
                  <InputGroup>
                    <InputGroupTextInput
                      v-bind="control"
                      type="number"
                      :min="1"
                      :step="1"
                      :clearable="false"
                      :disabled="field.state.value === null"
                      :model-value="field.state.value ?? ''"
                      :placeholder="t('tenantPlan.longTerm')"
                      input-class="text-right"
                      @update:model-value="value => field.handleChange(value === '' ? Number.NaN : Number(value))"
                      @blur="field.handleBlur"
                    />
                    <InputGroupAddon align="inline-end">
                      {{ t('tenantPlan.dayUnit') }}
                    </InputGroupAddon>
                  </InputGroup>
                  <LabeledCheckbox
                    :model-value="field.state.value === null"
                    :label="t('tenantPlan.longTerm')"
                    @update:model-value="checked => field.handleChange(checked ? null : DEFAULT_PLAN_DAYS)"
                  />
                </FormField>
              </template>
            </form.Field>
            <form.Field name="graceDays">
              <template #default="{ field }">
                <FormField :id="`${id}-graceDays`" v-slot="{ control }" :label="t('tenantPlan.graceDays')" :hint="t('tenantPlan.graceHint')" :errors="fieldErrors(field)">
                  <InputGroup>
                    <InputGroupTextInput v-bind="control" type="number" :model-value="field.state.value" :min="0" :max="3650" :step="1" :clearable="false" input-class="text-right" @update:model-value="value => field.handleChange(Number(value))" @blur="field.handleBlur" />
                    <InputGroupAddon align="inline-end">
                      {{ t('tenantPlan.dayUnit') }}
                    </InputGroupAddon>
                  </InputGroup>
                </FormField>
              </template>
            </form.Field>
          </FormGrid>
        </FormSection>

        <FormSection :title="t('tenantQuota.title')" :description="t('tenantPlan.quotaHint')">
          <form.Field name="quotas">
            <template #default="{ field }">
              <TenantQuotaFields :model-value="field.state.value" @update:model-value="field.handleChange" />
            </template>
          </form.Field>
        </FormSection>
      </div>

      <FormSection
        :title="t('tenantPlan.menus')"
        :description="t('tenantPlan.menuHint')"
        class="h-144 border-t p-base lg:col-span-3 lg:h-auto lg:min-h-0 lg:border-t-0"
        content-class="min-h-0 flex-1"
      >
        <template v-if="menus.isSuccess.value" #actions>
          <span class="shrink-0 text-caption-muted">
            {{ t('tenantPlan.selectedPages', { count: menu.selectedPageCount.value, total: menu.pages.value.length }) }}
          </span>
        </template>
        <TenantPlanMenuTree :selection="menu" :failed="menus.isError.value" :invalid-count="invalidMenuCount" @refresh="menus.refetch()" />
      </FormSection>
    </div>
  </FormSheet>
</template>
