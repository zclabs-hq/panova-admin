<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { SelectOption } from '../select'
import { cn } from '@panova/ui/lib/cn'
import { DEFAULT_PHONE_COUNTRY_CODE, PHONE_COUNTRY_CODES } from '@panova/utils/phone'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { OptionSelect } from '../select'
import TextInput from './TextInput.vue'

// 手机号输入：左侧选国际区号，右侧输入号码；id、name、autocomplete 和 blur 等原样传给号码输入框，拼成完整号码用 composePhone
defineOptions({ name: 'PhoneInput', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** 输入的号码，不含区号 */
  modelValue?: string
  /** 带加号的国际区号 */
  countryCode?: string
  /** 控件高度：sm 常规高度（h-control），md 宽松高度（h-control-spacious），与 TextInput 一致 */
  size?: 'sm' | 'md'
  /** 禁止选择区号和输入号码 */
  disabled?: boolean
  /** 号码输入框的占位文字 */
  placeholder?: string
  /** 整个控件的额外样式类 */
  class?: HTMLAttributes['class']
}>(), {
  modelValue: '',
  countryCode: DEFAULT_PHONE_COUNTRY_CODE,
  size: 'sm',
})

const emit = defineEmits<{
  /** 输入的新号码 */
  'update:modelValue': [value: string]
  /** 选中的新区号 */
  'update:countryCode': [value: string]
}>()

const { t } = useI18n()

/** 区号选项：选择框显示区号，下拉项右侧显示地区，按地区名、区号和地区标识都能搜到 */
const options = computed<SelectOption<string>[]>(() => PHONE_COUNTRY_CODES.map((item) => {
  const name = t(`phone.region.${item.region}`)

  return {
    label: item.code,
    value: item.code,
    hint: name,
    searchText: `${name} ${item.code} ${item.region}`,
  }
}))

/**
 * 选中区号后通知调用方，清空时回到默认区号
 *
 * @param value 选中的区号
 */
function handleCountryCodeChange(value: Nullable<string>) {
  emit('update:countryCode', value != null && value.length > 0
    ? value
    : DEFAULT_PHONE_COUNTRY_CODE)
}
</script>

<template>
  <div :class="cn('row w-full gap-tight', props.class)">
    <OptionSelect
      :model-value="props.countryCode"
      :options="options"
      :size="props.size"
      :disabled="props.disabled"
      :aria-label="t('phone.countryCode')"
      class="w-24 shrink-0"
      content-class="w-60"
      @update:model-value="handleCountryCodeChange"
    />
    <TextInput
      v-bind="$attrs"
      :model-value="props.modelValue"
      :size="props.size"
      :disabled="props.disabled"
      :placeholder="props.placeholder"
      type="tel"
      inputmode="tel"
      class="min-w-0 flex-1"
      @update:model-value="(v) => emit('update:modelValue', String(v))"
    />
  </div>
</template>
