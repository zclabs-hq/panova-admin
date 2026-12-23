<script setup lang="ts">
import type { SettingDefinitionType } from '@panova/framework/enums'
import type { SettingCenterContext } from '@panova/framework/plugin'
import { FormField } from '@panova/framework/components/form'
import { PreferenceFieldRow } from '@panova/framework/components/preferences'

// 设置字段行：可见、只读和可编辑状态按（设置组、字段）从上下文读取，标题和说明由调用方传入 i18n 文案；保存被校验拦下时，控件绑定插槽的 control 后显示该字段的错误
defineOptions({ name: 'SettingField' })

// Vue 对 Boolean 类型 prop 会把「未传」强制成 false 而不是 undefined，
// 默认值 true 表示调用方未限制该状态；不能只在模板中用 ?? 补默认值
const props = withDefaults(defineProps<{
  /** 系统设置上下文 */
  ctx: SettingCenterContext
  /** 设置组编码，取值见 SETTING_DEFINITION_TYPE */
  settingKey: SettingDefinitionType
  /** 字段编码 */
  field: string
  /** 字段标题（i18n 文案） */
  label: string
  /** 字段说明（i18n 文案），不传则不展示 */
  help?: string
  /** 额外显示条件，与字段自身可见性取交集；不传时视为满足 */
  when?: boolean
}>(), { when: true })
</script>

<template>
  <PreferenceFieldRow
    v-if="props.when && props.ctx.fieldVisible(props.settingKey, props.field)"
    :label="props.label"
    :description="props.help"
    :readonly="props.ctx.fieldReadonly(props.settingKey, props.field)"
  >
    <FormField v-slot="{ control }" class="w-full min-w-0" :errors="props.ctx.validationErrors.value[props.field]">
      <div class="row min-w-0 justify-end">
        <slot
          :editable="props.ctx.fieldEditable(props.settingKey, props.field)"
          :control="{ ...control, 'aria-label': props.label }"
        />
      </div>
    </FormField>
  </PreferenceFieldRow>
</template>
