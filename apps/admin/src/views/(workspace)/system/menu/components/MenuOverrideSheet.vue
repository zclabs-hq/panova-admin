<script setup lang="ts">
import type { FormAction } from '@panova/framework/composables/table-page'
import type { SysMenuResult } from '@panova/framework/service/api'
import type { MenuOverrideFormValues } from '../shared/override-form'
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { focusFirstInvalidField } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { pickOverrideForm } from '../shared/override-form'

// 菜单显示配置的编辑抽屉：只改显示名/图标/排序/可见性，清空即恢复平台默认
defineOptions({ name: 'MenuOverrideSheet' })

const props = defineProps<Props>()

interface Props {
  /** 租户菜单展示覆盖配置的表单状态与提交入口 */
  form: FormAction<SysMenuResult, MenuOverrideFormValues>
}

const { t } = useI18n()

/** 打开时用当前菜单的覆写值回填表单 */
function buildDefault(): MenuOverrideFormValues {
  return props.form.row.value
    ? pickOverrideForm(props.form.row.value)
    : {
        displayName: '',
        iconOverride: '',
        sortOverride: null,
        visible: 1,
      }
}

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 租户菜单显示覆写的提交表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: buildDefault(),
  canSubmitWhenInvalid: true,
  onSubmit: ({ value }) => {
    props.form.handleSubmit(value)
  },
})

watch(() => props.form.open.value, (open) => {
  if (open) {
    form.reset(buildDefault())
  }
})

/** 抽屉关闭时结束当前菜单编辑 */
const open = computed({
  get: () => props.form.open.value,
  set: (v) => {
    if (!v) {
      props.form.handleCloseSheet()
    }
  },
})

/** 平台菜单原名称，作为占位提示与清空覆写后的参照 */
const platformName = computed(() => props.form.row.value?.tenantMenu?.defaultName ?? '')

/** 平台菜单原图标，作为清空覆写后的参照 */
const platformIcon = computed(() => props.form.row.value?.tenantMenu?.defaultIcon ?? '')

/** 平台菜单原排序，作为清空覆写后的参照 */
const platformSort = computed(() => String(props.form.row.value?.tenantMenu?.defaultSort ?? 0))
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="t('page.system.menu.override.editTitle')"
    :description="t('page.system.menu.override.resetHint')"
    :loading="props.form.submitting.value"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
          <form.Field name="displayName">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.override.displayName')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="platformName"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="iconOverride">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.override.icon')">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="platformIcon"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="sortOverride">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.override.sort')">
                <TextInput
                  v-bind="control"
                  type="number"
                  :model-value="field.state.value ?? ''"
                  :placeholder="platformSort"
                  @update:model-value="(v) => field.handleChange(v === '' || v == null ? null : Number(v))"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="visible">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.system.menu.override.visible')">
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
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
