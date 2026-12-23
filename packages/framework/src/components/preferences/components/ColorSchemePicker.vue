<script setup lang="ts">
import { ChevronsUpDown } from '@lucide/vue'
import { COLOR_SCHEMES, DEFAULT_COLOR_SCHEME, getColorScheme } from '@panova/framework/constants/theme'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Button } from '@panova/ui/components/ui/button'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ColorSchemeSwatches from './ColorSchemeSwatches.vue'

// 配色方案下拉选择器，选项带预览色块
defineOptions({ name: 'ColorSchemePicker' })

const props = defineProps<{
  /** 选择器输入控件的 DOM 标识 */
  id?: string
  /** 当前选中的配色方案 */
  modelValue: App.ColorScheme
  /** 当前实际明暗模式，用于预览色块 */
  dark: boolean
  /** 色弱模式下预览对应色块 */
  colorWeak?: boolean
  /** 禁止修改当前方案 */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** 返回选中的配色方案标识 */
  'update:modelValue': [value: App.ColorScheme]
}>()

const { t } = useI18n()

/** 未识别的配色标识按配色注册表的默认规则回退 */
const selectedScheme = computed(() => getColorScheme(props.modelValue))

/** 为配色清单补齐翻译标签和搜索文字 */
const options = computed(() => COLOR_SCHEMES.map(scheme => ({
  ...scheme,
  label: t(scheme.labelKey),
  searchText: `${t(scheme.labelKey)} ${scheme.name}`,
})))

/**
 * 仅接受注册表中存在的配色标识；禁用时选择器不会打开，无需再判断
 * @param value 选择器返回的候选值
 */
function handleSelect(value: unknown) {
  const scheme = COLOR_SCHEMES.find(option => option.value === value)

  if (scheme)
    emit('update:modelValue', scheme.value)
}
</script>

<template>
  <!-- OptionSelect 的根节点不接收 class，宽度和行内收缩交给外层容器 -->
  <div class="w-full min-w-0">
    <OptionSelect
      :id="props.id"
      :model-value="selectedScheme.value"
      :options="options"
      :disabled="props.disabled"
      :aria-label="`${t('preferences.colorScheme')}：${t(selectedScheme.labelKey)} ${selectedScheme.name}`"
      search-mode="none"
      align="end"
      class="w-full"
      @update:model-value="handleSelect"
    >
      <template #trigger="{ open }">
        <Button
          variant="outline"
          size="sm"
          role="combobox"
          :aria-expanded="open"
          :disabled="props.disabled"
          class="w-full min-w-0 justify-between gap-tight px-tight font-normal has-[>svg]:px-tight"
        >
          <ColorSchemeSwatches :scheme="selectedScheme" :dark="props.dark" :color-weak="props.colorWeak" />
          <span class="min-w-0 flex-1 truncate text-left">
            {{ t(selectedScheme.labelKey) }}
            <span v-if="t(selectedScheme.labelKey) !== selectedScheme.name" class="ml-1 text-muted-foreground">· {{ selectedScheme.name }}</span>
          </span>
          <ChevronsUpDown class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </template>
      <template #option="{ option }">
        <ColorSchemeSwatches :scheme="option" :dark="props.dark" :color-weak="props.colorWeak" />
        <span class="row min-w-0 flex-1 gap-tight overflow-hidden">
          <span class="shrink-0">{{ option.label }}</span>
          <span v-if="option.label !== option.name" class="truncate text-muted-foreground">{{ option.name }}</span>
        </span>
        <span v-if="option.value === DEFAULT_COLOR_SCHEME" class="shrink-0 text-caption-muted">{{ t('preferences.builtinDefault') }}</span>
      </template>
    </OptionSelect>
  </div>
</template>
