<script setup lang="ts">
import type { ColorSchemeMeta } from '@panova/framework/constants/theme'

// 配色方案的三枚预览色块
defineOptions({ name: 'ColorSchemeSwatches' })

const props = defineProps<{
  /** 待预览的方案及其 CSS 预设名称 */
  scheme: ColorSchemeMeta
  /** 采用深色方案的色值 */
  dark: boolean
  /** 色弱模式下采用对应覆盖色 */
  colorWeak?: boolean
}>()
</script>

<template>
  <span aria-hidden="true" class="theme-scope row shrink-0" :class="[`scheme-${props.scheme.preset}`, { 'dark': props.dark, 'color-weak': props.colorWeak }]">
    <span class="scheme-swatch bg-(--primary)" />
    <span class="scheme-swatch bg-(--muted-foreground)" />
    <span class="scheme-swatch bg-(--muted)" />
  </span>
</template>

<style scoped>
@reference '@panova/ui/styles/globals.css';

.scheme-swatch {
  @apply size-4 shrink-0 rounded-full border border-background;
  box-shadow: 0 0 0 1px var(--border);
}

.scheme-swatch + .scheme-swatch {
  margin-inline-start: calc(var(--spacing-tight) * -0.75);
}
</style>
