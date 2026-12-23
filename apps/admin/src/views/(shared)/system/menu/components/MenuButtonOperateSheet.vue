<script setup lang="ts">
import type { MenuOperateCtx } from '../composables/useMenuPage'
import type { ButtonFormValues } from '../shared/button-form'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { WORKSPACE_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { getIcon } from '@panova/ui/lib/icons'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  MENU_DOMAIN_OPTIONS,
} from '../composables/useMenuDomainEdit'
import { useMenuFormSchemas } from '../form/schema'
import { createDefaultButtonForm, normalizeButtonDomains, pickButtonForm } from '../shared/button-form'
import {
  hasValidPermissionEntries,
  parsePermissionEntries,
  serializePermissionEntries,
} from '../shared/button-permission'
import MenuButtonPermissionInput from './MenuButtonPermissionInput.vue'
import MenuDomainCheckboxes from './MenuDomainCheckboxes.vue'

// 菜单按钮权限新增和编辑共用的侧边表单，分基本信息和设置两段
defineOptions({ name: 'MenuButtonOperateSheet' })

const props = defineProps<Props>()

interface Props {
  /** 按钮新增和编辑上下文 */
  button: MenuOperateCtx['button']
  /** 平台入口允许编辑可用业务域 */
  showDomainControls?: boolean
}

const { t } = useI18n()

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 按钮字段的动态校验规则 */
const schemas = useMenuFormSchemas()

/** 父菜单、编辑行、模式和提交操作 */
const { open: sheetOpen, mode, submitting, row, handleSubmit, handleCloseSheet, parentMenu } = props.button

/** 抽屉开关，关闭时通知表单流程重置状态 */
const open = computed({
  get: () => sheetOpen.value,
  set: (value) => {
    if (!value) {
      handleCloseSheet()
    }
  },
})

/** 可选的按钮业务域：平台域仅在父菜单包含平台域时可选，租户域始终可选 */
const domainOptions = computed(() => {
  const parentDomains = normalizeButtonDomains(parentMenu.value?.domains)

  return MENU_DOMAIN_OPTIONS.filter(option => option.value === WORKSPACE_TYPE.TENANT || parentDomains.includes(option.value))
})

/** 当前按钮可编辑的多条权限码 */
const permissionEntries = ref<string[]>([])

/** 权限码为空或重复时的校验提示 */
const permissionError = ref('')

/** 从当前按钮权限文本解析可编辑的权限条目 */
function buildPermissionEntries(): string[] {
  if (mode.value === 'edit' && row.value) {
    return parsePermissionEntries(row.value.permission)
  }
  return []
}

/** 根据新增或编辑模式生成按钮表单的初始值 */
function buildDefault(): ButtonFormValues {
  if (mode.value === 'edit' && row.value) {
    return pickButtonForm(row.value)
  }
  // 新增按钮默认继承父菜单的可用范围，用户可在其范围内再缩小
  return {
    ...createDefaultButtonForm(),
    domains: normalizeButtonDomains(parentMenu.value?.domains),
  }
}

/** 表单字段与错误焦点共用的稳定 ID */
const formId = useId()

/** 按钮草稿、校验和提交操作 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.buttonSchema),
  },
  onSubmit: ({ value }) => {
    const permission = serializePermissionEntries(permissionEntries.value)

    if (!hasValidPermissionEntries(permissionEntries.value)) {
      permissionError.value = t('form.required')
      return
    }
    permissionError.value = ''
    handleSubmit({ ...value, permission })
  },
})

/** 重置按钮表单、权限条目和权限校验错误 */
function resetForm() {
  form.reset(buildDefault())
  permissionEntries.value = buildPermissionEntries()
  permissionError.value = ''
}

watch(
  () => [open.value, row.value, mode.value],
  ([isOpen]) => {
    if (isOpen) {
      resetForm()
    }
  },
)

/**
 * 同步按钮权限条目，并在输入合法后清除错误提示
 * @param entries 当前编辑的完整权限码列表
 */
function handlePermissionEntriesChange(entries: string[]) {
  permissionEntries.value = entries
  if (permissionError.value && hasValidPermissionEntries(entries)) {
    permissionError.value = ''
  }
}

/** 侧边表单标题随新增、编辑模式和所属菜单切换 */
const title = computed(() => {
  const action = mode.value === 'edit'
    ? `${t('common.edit')}${t('page.system.menu.button')}`
    : `${t('common.create')}${t('page.system.menu.button')}`

  const parentName = parentMenu.value && menuName(parentMenu.value)

  return parentName
    ? `${action} - ${parentName}`
    : action
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    width="sm"
    :loading="submitting"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：所属菜单、按钮名称和权限码列表，权限码至少填一条才能提交 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <FormField v-if="parentMenu" :label="t('page.system.menu.parentId')" class="md:col-span-2">
            <div class="row h-control gap-tight rounded-md surface-muted px-base text-sm">
              <component :is="getIcon(parentMenu.icon)" v-if="parentMenu.icon" class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span class="min-w-0 truncate" :title="menuName(parentMenu)">{{ menuName(parentMenu) }}</span>
            </div>
          </FormField>

          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.menu.buttonName')"
                required
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.namePlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <FormField
            :id="`${formId}-permission-entries`"
            v-slot="{ control }"
            class="md:col-span-2"
            :label="t('page.system.menu.permission')"
            required
            :hint="t('page.system.menu.permissionHint')"
            :errors="permissionError"
          >
            <MenuButtonPermissionInput
              v-bind="control"
              :model-value="permissionEntries"
              @update:model-value="handlePermissionEntriesChange"
            />
          </FormField>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field
            v-if="props.showDomainControls"
            name="domains"
          >
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.menu.domains')"
                required
                :errors="fieldErrors(field)"
              >
                <MenuDomainCheckboxes
                  :options="domainOptions"
                  :control="control"
                  :model-value="field.state.value"
                  @update:model-value="field.handleChange"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="sort">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
