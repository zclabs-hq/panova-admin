<script setup lang="ts">
import type { MenuOperateCtx } from '../composables/useMenuPage'
import type { MenuFormValues } from '../shared/menu-form'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { DICT_TYPE, isMenuPage, MENU_TYPE } from '@panova/framework/enums'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { getInstalledPlugins } from '@panova/kit'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { getIcon } from '@panova/ui/lib/icons'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  detectDomainNarrow,
  formatMenuDomainNames,
  MENU_DOMAIN_OPTIONS,
} from '../composables/useMenuDomainEdit'
import { useMenuFormSchemas } from '../form/schema'
import { createDefaultMenuForm, pickMenuForm } from '../shared/menu-form'
import MenuDomainCheckboxes from './MenuDomainCheckboxes.vue'

// 菜单目录与菜单项新增、编辑共用的侧边表单，分基本信息、路由和设置三段
defineOptions({ name: 'MenuOperateSheet' })

const props = defineProps<Props>()

/** 菜单新增、编辑流程提供的状态 */
interface Props {
  /** 当前菜单编辑上下文 */
  menu: MenuOperateCtx['menu']
  /** 平台入口允许编辑菜单所属业务域 */
  showDomainControls?: boolean
}

const { t } = useI18n()

/** 菜单和按钮的显示名称，多语言 Key 有翻译时优先 */
const { menuName } = useMenuLabel()

/** 父页面提供的编辑状态与提交操作 */
const { open: sheetOpen, mode, submitting, row, parent, handleSubmit, handleCloseSheet } = props.menu

/** 抽屉开关，关闭时通知表单流程重置状态 */
const open = computed({
  get: () => sheetOpen.value,
  set: (value) => {
    if (!value) {
      handleCloseSheet()
    }
  },
})

/** 当前是否正在创建一级目录 */
const isRoot = computed(() => parent.value === null)

/** 菜单类型字典和显示标签 */
const typeDict = useDict(DICT_TYPE.MENU_TYPE)

/** 菜单分组的可选项 */
const menuGroupOptions = useDict(DICT_TYPE.MENU_GROUP).options

/** 根据父级位置生成的菜单校验规则 */
const schemas = useMenuFormSchemas({ isRoot })

/** 根据新增或编辑模式生成菜单表单的初始值 */
function buildDefault(): MenuFormValues {
  if (mode.value === 'edit' && row.value) {
    return pickMenuForm(row.value)
  }
  // 创建：一级默认目录，子级默认菜单
  return {
    ...createDefaultMenuForm(),
    type: isRoot.value ? MENU_TYPE.DIRECTORY : MENU_TYPE.MENU,
  }
}

/** 表单字段与错误焦点共用的 ID */
const formId = useId()

/** 菜单草稿、动态校验和提交流程 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schemas.menuSchema),
  },
  onSubmit: ({ value }) => {
    handleSubmit(value)
  },
})

watch(open, (isOpen) => {
  if (isOpen) {
    form.reset(buildDefault())
  }
})

/** 菜单表单不允许直接选择按钮类型 */
const typeOptions = computed(() =>
  typeDict.options.value
    .filter(o => Number(o.value) !== MENU_TYPE.BUTTON)
    .map(o => ({
      value: Number(o.value),
      label: o.label,
    })),
)

/** 菜单类型、外链和可用范围变化时读取当前草稿 */
const formValues = form.useSelector(state => state.values)

/** 所属前端插件选项，来源为当前已安装插件注册表；历史归属对应插件暂未安装时追加只读选项保留原值 */
const pluginOptions = computed(() => {
  const registered = getInstalledPlugins().map(plugin => ({
    value: plugin.id,
    label: `${plugin.name} (${plugin.id})`,
  }))

  const currentPluginId = formValues.value.pluginId.trim()

  if (currentPluginId && !registered.some(option => option.value === currentPluginId)) {
    return [
      ...registered,
      {
        value: currentPluginId,
        label: t('page.system.menu.pluginUninstalledOption', { pluginId: currentPluginId }),
      },
    ]
  }

  return registered
})

/** 仅页面菜单显示路由和组件字段 */
const showMenuFields = computed(() => isMenuPage(formValues.value.type))

/** 非外链菜单必须填写路由信息 */
const routeFieldsRequired = computed(() => showMenuFields.value && !formValues.value.linkUrl)

/** 非 iframe 页面必须填写组件路径 */
const componentRequired = computed(() => routeFieldsRequired.value && !formValues.value.iframeUrl)

/** 编辑时缩小菜单可用范围的影响提示 */
const domainWarning = computed(() => {
  if (!props.showDomainControls || mode.value !== 'edit' || !row.value) {
    return ''
  }

  const removed = detectDomainNarrow(row.value.domains, formValues.value.domains)

  return removed.length > 0
    ? t('page.system.menu.domainNarrowWarning', {
        domains: formatMenuDomainNames(removed, t),
      })
    : ''
})

/** 侧边表单标题随模式、类型和父菜单变化 */
const title = computed(() => {
  const action = mode.value === 'edit'
    ? t('common.edit')
    : t('common.create')

  const typeLabel = typeDict.label(formValues.value.type)

  const parentName = parent.value && menuName(parent.value)

  return parentName
    ? `${action}${typeLabel} - ${parentName}`
    : `${action}${typeLabel}`
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="title"
    :loading="submitting"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：定位与类型、名称与多语言、图标与插件归属，固定三行两列 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <FormField v-if="parent" :label="t('page.system.menu.parentId')">
            <div class="row h-control gap-tight rounded-md surface-muted px-base text-sm">
              <component :is="getIcon(parent.icon)" v-if="parent.icon" class="size-4 shrink-0 text-muted-foreground" />
              <span class="min-w-0 truncate" :title="menuName(parent)">{{ menuName(parent) }}</span>
            </div>
          </FormField>

          <form.Field name="type">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" :label="t('page.system.menu.type')" required>
                <SegmentedButtonGroup
                  class="w-fit"
                  :model-value="field.state.value"
                  :options="typeOptions"
                  @update:model-value="(v) => field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field
            v-if="isRoot"
            name="groupLabel"
          >
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.groupLabel')"
                required
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="menuGroupOptions"
                  :placeholder="t('page.system.menu.groupLabelPlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="name">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.name')"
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

          <form.Field name="i18nKey">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.i18nKey')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="icon">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.icon')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.examplePlaceholder', { example: 'Settings / Users / ...' })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                >
                  <template v-if="field.state.value.trim()" #prefix>
                    <component :is="getIcon(field.state.value.trim())" class="size-4" />
                  </template>
                </TextInput>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="pluginId">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.pluginId')"
                :errors="fieldErrors(field)"
              >
                <OptionSelect
                  v-bind="control"
                  :model-value="field.state.value"
                  :options="pluginOptions"
                  :placeholder="t('page.system.menu.pluginIdPlaceholder')"
                  clearable
                  @update:model-value="(v) => field.handleChange(String(v ?? ''))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 路由：目录仅填路由名与路径；菜单项补充整行组件路径及并排互斥的外链 / iframe 地址 -->
      <FormSection :title="t('form.section.route')">
        <FormGrid>
          <form.Field
            name="routeName"
          >
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.routeName')"
                :required="routeFieldsRequired"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.routeNamePlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field
            name="routePath"
          >
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.routePath')"
                :required="routeFieldsRequired"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.routePathPlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="showMenuFields" name="component">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                class="md:col-span-2"
                :label="t('page.system.menu.component')"
                :required="componentRequired"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.componentPlaceholder')"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="showMenuFields" name="linkUrl">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.linkUrl')"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.linkUrlPlaceholder')"
                  @update:model-value="(v) => {
                    field.handleChange(String(v))
                    if (v)
                      form.setFieldValue('iframeUrl', '')
                  }"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="showMenuFields" name="iframeUrl">
            <template #default="{ field }">
              <FormField
                :id="`${formId}-${field.name}`"
                v-slot="{ control }"
                :label="t('page.system.menu.iframeUrl')"
                :errors="fieldErrors(field)"
              >
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('page.system.menu.iframeUrlPlaceholder')"
                  @update:model-value="(v) => {
                    field.handleChange(String(v))
                    if (v)
                      form.setFieldValue('linkUrl', '')
                  }"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 设置：可用范围跨整行；可见状态、路由缓存、状态与排序按两列排布 -->
      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field v-if="props.showDomainControls" name="domains">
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
                  :options="MENU_DOMAIN_OPTIONS"
                  :control="control"
                  :model-value="field.state.value"
                  @update:model-value="field.handleChange"
                />
                <!-- 编辑时若缩小可用范围，提示可能影响已开通租户，避免误删已有范围 -->
                <p v-if="domainWarning && fieldErrors(field).length === 0" class="text-xs text-warning">
                  {{ domainWarning }}
                </p>
              </FormField>
            </template>
          </form.Field>

          <form.Field name="visible">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.visible')">
                <StatusSwitch
                  v-bind="control"
                  :model-value="field.state.value"
                  :on-label="t('page.system.menu.override.visibleShow')"
                  :off-label="t('page.system.menu.override.visibleHide')"
                  @update:model-value="(v) => field.handleChange(v)"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field v-if="showMenuFields" name="keepAlive">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.keepAlive')">
                <StatusSwitch
                  v-bind="control"
                  :model-value="field.state.value"
                  :on-label="t('common.yes')"
                  :off-label="t('common.no')"
                  @update:model-value="(v) => field.handleChange(v)"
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

          <form.Field name="sort">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :clearable="false"
                  :model-value="field.state.value"
                  @update:model-value="(v) => field.handleChange(Number(v))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
