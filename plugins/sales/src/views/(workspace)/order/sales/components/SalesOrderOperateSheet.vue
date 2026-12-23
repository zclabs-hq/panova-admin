<script setup lang="ts">
import type { FormAction } from '@panova/framework/composables/table-page'
import type { IndexedTableFieldPermissions } from '@panova/framework/mechanisms/field-permission'
import type { TableCustomFieldResult } from '@panova/framework/service/api'
import type { SalesOrderResult } from '#/service/api'
import type { SalesOrderFormValues } from '../shared/sales-order-form'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { CUSTOM_FIELDS_FORM_NAME, CustomFieldFormSection, pickCustomFieldErrors } from '@panova/framework/mechanisms/custom-fields'
import { EMPTY_INVALID_FIELD_PERMISSIONS, isFieldHidden, isFieldReadOnly } from '@panova/framework/mechanisms/field-permission'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { SALES_DICT_TYPE } from '#/enums'
import { useSalesOrderFormDefaults } from '../composables/useSalesOrderFormDefaults'
import { useSalesOrderFormSchemas } from '../form/schema'
import { SALES_ORDER_AMOUNT_INPUT_MAX } from '../shared/sales-order-amount'

interface Props {
  /** 表格页提供的新增和编辑流程 */
  form: FormAction<SalesOrderResult, SalesOrderFormValues>
  /** 当前用户在销售订单资源下的生效字段权限索引 */
  fieldPermissions?: IndexedTableFieldPermissions
  /** 字段权限是否已加载完成，未就绪时禁止提交 */
  fieldPermissionsReady?: boolean
  /** 后端判定当前用户是否允许新建订单 */
  canCreateOrder?: boolean
  /** 当前租户可见的销售订单自定义字段定义 */
  customFieldDefs?: readonly TableCustomFieldResult[]
}

// 新增和编辑共用一张表单；新增归属由当前用户的主部门自动确定
defineOptions({ name: 'SalesOrderOperateSheet' })

const props = withDefaults(defineProps<Props>(), {
  fieldPermissions: () => EMPTY_INVALID_FIELD_PERMISSIONS,
  fieldPermissionsReady: false,
  canCreateOrder: false,
  customFieldDefs: () => [],
})

const { t } = useI18n()

/** 当前生效字段权限的响应式引用 */
const fieldPermissionsRef = computed(() => props.fieldPermissions)

/** 当前启用自定义字段定义的响应式引用 */
const customFieldDefsRef = computed(() => props.customFieldDefs)

/** 新增与编辑模式使用的动态校验规则 */
const schemas = useSalesOrderFormSchemas(props.form.mode, fieldPermissionsRef, customFieldDefsRef)

/** 新增模式下存在必填受控字段不可编辑时，阻止提交并在抽屉内提示原因 */
const createBlocked = computed(
  () => props.form.mode.value === 'create'
    && props.fieldPermissionsReady
    && !props.canCreateOrder,
)

/** 字段权限未就绪或新建被禁止时，统一阻止表单提交 */
const submitBlocked = computed(() => !props.fieldPermissionsReady || createBlocked.value)

/**
 * 判断受控字段是否对当前用户隐藏（新增与编辑均受控）
 * @param fieldKey 受控字段键
 * @returns 隐藏时返回 true
 */
function isHidden(fieldKey: 'billType' | 'amount' | 'remark') {
  return isFieldHidden(props.fieldPermissions, fieldKey)
}

/**
 * 判断受控字段是否对当前用户只读（新增与编辑均受控）
 * @param fieldKey 受控字段键
 * @returns 只读时返回 true
 */
function isReadOnly(fieldKey: 'billType' | 'amount' | 'remark') {
  return isFieldReadOnly(props.fieldPermissions, fieldKey)
}

/** 单据类型选项及其显示文字 */
const billTypeDict = useDict(SALES_DICT_TYPE.SALES_BILL_TYPE)

/** 新增订单的归属由组合式函数读取，表单只在创建和打开时获取初值 */
const buildDefault = useSalesOrderFormDefaults(props.form, customFieldDefsRef, fieldPermissionsRef)

/** 连接表单字段与错误焦点的稳定 ID */
const formId = useId()

/** 管理草稿、校验和提交 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.salesOrderSchema),
  },
  onSubmit: ({ value }) => {
    if (submitBlocked.value) {
      return
    }
    props.form.handleSubmit(value)
  },
})

/** 从动态校验结果中提取自定义字段按字段键索引的错误提示 */
const customFieldErrors = form.useStore(state => pickCustomFieldErrors(state.errorMap.onDynamic))

// 每次打开都按当前模式重建，避免上一次新增或编辑的草稿串入
watch(() => props.form.open.value, (open) => {
  if (open) {
    const next = buildDefault()

    form.reset(next)
  }
})

/** FormSheet 只能请求关闭，真正的打开时机由 table-page 编辑流程控制 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v) {
      props.form.handleCloseSheet()
    }
  },
})

/** 单据号只读展示：编辑显示原编号，新建提示保存后自动生成 */
const billNoText = computed(() =>
  props.form.mode.value === 'edit' && props.form.row.value
    ? props.form.row.value.billNo
    : t('page.sales.order.billNoAuto'),
)

/** 弹层标题随新增、编辑模式切换 */
const title = computed(() =>
  props.form.mode.value === 'edit'
    ? t('page.sales.order.editTitle')
    : t('page.sales.order.createTitle'),
)
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="props.form.submitting.value"
    :ok-disabled="submitBlocked"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <p
        v-if="createBlocked"
        role="status"
        class="rounded-md border bg-muted/50 px-base py-tight text-caption-muted"
      >
        {{ t('page.sales.order.createDisabledHint') }}
      </p>
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <!-- 单据号由编码规则生成：新建时提示保存后生成，编辑时只读展示原编号 -->
          <FormField
            :id="`${formId}-billNo`"
            v-slot="{ control }"
            :label="t('fields.billNo')"
          >
            <TextInput
              v-bind="control"
              :model-value="billNoText"
              readonly
              disabled
            />
          </FormField>

          <form.Field v-if="!isHidden('billType')" name="billType">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.billType')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="billTypeDict.options.value"
                  :disabled="isReadOnly('billType')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="!isHidden('amount')" name="amount">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('fields.amount')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  type="number"
                  min="0"
                  :max="SALES_ORDER_AMOUNT_INPUT_MAX"
                  step="0.01"
                  :model-value="field.state.value"
                  :disabled="isReadOnly('amount')"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="!isHidden('remark')" name="remark">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.remark')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :disabled="isReadOnly('remark')"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.remark') })"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <form.Field v-if="props.customFieldDefs.length > 0" :name="CUSTOM_FIELDS_FORM_NAME">
        <template #default="{ field }">
          <CustomFieldFormSection
            :defs="props.customFieldDefs"
            :field-permissions="props.fieldPermissions"
            :model-value="field.state.value"
            :errors="customFieldErrors"
            @update:model-value="(v) => field.handleChange(v)"
          />
        </template>
      </form.Field>
    </div>
  </FormSheet>
</template>
