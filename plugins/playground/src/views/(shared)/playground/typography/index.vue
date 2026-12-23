<script setup lang="ts">
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'

/** 间距档位：token 名、示意条宽度类与适用场景 */
interface SpacingToken {
  name: string
  barClass: string
  rem: string
  usageKey: string
}

/** 文字样式：utility 名与适用场景 */
interface TextToken {
  name: string
  usageKey: string
}

/** 布局 utility：类名、等价写法与示意子项的排布 */
interface LayoutToken {
  name: string
  equivalent: string
  boxClass: string
}

// 间距与文字规范演示页，含间距档位、文字样式和布局工具类
defineOptions({ name: 'PlaygroundTypography' })

const { t } = useI18n()

/** 四档页面间距，示意条宽度与档位同名，随界面尺寸偏好缩放 */
const SPACING_TOKENS: readonly SpacingToken[] = Object.freeze([
  {
    name: 'tight',
    barClass: 'w-tight',
    rem: '0.5rem',
    usageKey: 'page.playground.typography.spacingTight',
  },
  {
    name: 'base',
    barClass: 'w-base',
    rem: '1rem',
    usageKey: 'page.playground.typography.spacingBase',
  },
  {
    name: 'loose',
    barClass: 'w-loose',
    rem: '1.5rem',
    usageKey: 'page.playground.typography.spacingLoose',
  },
  {
    name: 'shell',
    barClass: 'w-shell',
    rem: '2rem',
    usageKey: 'page.playground.typography.spacingShell',
  },
])

/** 标题按职责分四档，辅助文字按字号分三档 */
const TEXT_TOKENS: readonly TextToken[] = Object.freeze([
  { name: 'text-title-page', usageKey: 'page.playground.typography.titlePage' },
  { name: 'text-title-lg', usageKey: 'page.playground.typography.titleLg' },
  { name: 'text-title', usageKey: 'page.playground.typography.title' },
  { name: 'text-title-compact', usageKey: 'page.playground.typography.titleCompact' },
  { name: 'text-description-muted', usageKey: 'page.playground.typography.descriptionMuted' },
  { name: 'text-label-muted', usageKey: 'page.playground.typography.labelMuted' },
  { name: 'text-caption-muted', usageKey: 'page.playground.typography.captionMuted' },
])

/** 常用布局 utility，代替手写 flex 组合 */
const LAYOUT_TOKENS: readonly LayoutToken[] = Object.freeze([
  { name: 'row', equivalent: 'flex items-center', boxClass: 'row gap-tight' },
  { name: 'row-between', equivalent: 'flex items-center justify-between', boxClass: 'row-between gap-tight' },
  { name: 'row-center', equivalent: 'flex items-center justify-center', boxClass: 'row-center gap-tight' },
  { name: 'col', equivalent: 'flex flex-col', boxClass: 'col gap-tight' },
])
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.typography')" :description="t('page.playground.typography.subtitle')" />

    <!-- 间距档位：示意条宽度即档位距离 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.typography.spacingTitle') }}
      </h2>
      <div class="col divide-y rounded-lg border">
        <div
          v-for="token in SPACING_TOKENS"
          :key="token.name"
          class="grid grid-cols-[6rem_4rem_1fr] items-center gap-base px-base py-tight sm:grid-cols-[6rem_4rem_3rem_1fr]"
        >
          <code class="font-mono text-sm">{{ token.name }}</code>
          <span class="text-caption-muted">{{ token.rem }}</span>
          <div class="hidden sm:block">
            <div class="h-4 rounded-sm bg-primary/60" :class="token.barClass" />
          </div>
          <span class="text-description-muted">{{ t(token.usageKey) }}</span>
        </div>
      </div>
      <p class="rounded-md bg-muted/50 px-base py-tight text-caption-muted">
        {{ t('page.playground.typography.spacingNote') }}
      </p>
    </section>

    <!-- 文字样式：每行用自身样式渲染 utility 名 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.typography.textTitle') }}
      </h2>
      <div class="col divide-y rounded-lg border">
        <div
          v-for="token in TEXT_TOKENS"
          :key="token.name"
          class="grid gap-tight px-base py-tight sm:grid-cols-[18rem_1fr] sm:items-center sm:gap-base"
        >
          <span :class="token.name">{{ token.name }}</span>
          <span class="text-description-muted">{{ t(token.usageKey) }}</span>
        </div>
      </div>
    </section>

    <!-- 布局 utility：示意子项的排布方式 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.typography.layoutTitle') }}
      </h2>
      <div class="grid gap-base sm:grid-cols-2">
        <div v-for="token in LAYOUT_TOKENS" :key="token.name" class="col gap-tight rounded-lg border p-base">
          <div class="row-between gap-tight">
            <code class="font-mono text-sm">{{ token.name }}</code>
            <span class="truncate text-caption-muted">{{ token.equivalent }}</span>
          </div>
          <div class="rounded-md bg-muted/50 p-tight" :class="token.boxClass">
            <span class="h-6 w-12 rounded-sm bg-primary/60" />
            <span class="h-6 w-8 rounded-sm bg-primary/40" />
            <span class="h-6 w-10 rounded-sm bg-primary/25" />
          </div>
        </div>
      </div>
    </section>
  </PageMain>
</template>
