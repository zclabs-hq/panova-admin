<script setup lang="ts">
import { CircleCheck, CircleX, Info, TriangleExclamationPoint } from '@lucide/vue'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { useI18n } from 'vue-i18n'

// 颜色 Playground 页
defineOptions({ name: 'PlaygroundColor' })

const { t } = useI18n()
</script>

<template>
  <!-- 颜色语义演示页：展示成功/信息/警告/错误四种语义色 -->
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.color')" :description="t('page.playground.color.subtitle')" />

    <!-- 标签样式：同一组语义色的实心、轻量、描边三种呈现 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.color.labelTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.color.labelDesc') }}
        </p>
      </div>

      <div class="col gap-tight">
        <div class="row flex-wrap gap-tight">
          <span class="w-10 shrink-0 text-caption-muted">实心</span>
          <span class="row-inline gap-1 rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"><CircleCheck class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.success') }}</span>
          <span class="row-inline gap-1 rounded-full bg-info px-2.5 py-0.5 text-xs font-medium text-info-foreground"><Info class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.info') }}</span>
          <span class="row-inline gap-1 rounded-full bg-warning px-2.5 py-0.5 text-xs font-medium text-warning-foreground"><TriangleExclamationPoint class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.warning') }}</span>
          <span class="row-inline gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"><CircleX class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.error') }}</span>
        </div>
        <div class="row flex-wrap gap-tight">
          <span class="w-10 shrink-0 text-caption-muted">轻量</span>
          <span class="row-inline gap-1 rounded-full bg-success-subtle px-2.5 py-0.5 text-xs font-medium text-success"><CircleCheck class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.success') }}</span>
          <span class="row-inline gap-1 rounded-full bg-info-subtle px-2.5 py-0.5 text-xs font-medium text-info"><Info class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.info') }}</span>
          <span class="row-inline gap-1 rounded-full bg-warning-subtle px-2.5 py-0.5 text-xs font-medium text-warning"><TriangleExclamationPoint class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.warning') }}</span>
          <span class="row-inline gap-1 rounded-full bg-destructive-subtle px-2.5 py-0.5 text-xs font-medium text-destructive"><CircleX class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.error') }}</span>
        </div>
        <div class="row flex-wrap gap-tight">
          <span class="w-10 shrink-0 text-caption-muted">描边</span>
          <span class="row-inline gap-1 rounded-full border border-success/50 px-2.5 py-0.5 text-xs font-medium text-success"><CircleCheck class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.success') }}</span>
          <span class="row-inline gap-1 rounded-full border border-info/50 px-2.5 py-0.5 text-xs font-medium text-info"><Info class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.info') }}</span>
          <span class="row-inline gap-1 rounded-full border border-warning/50 px-2.5 py-0.5 text-xs font-medium text-warning"><TriangleExclamationPoint class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.warning') }}</span>
          <span class="row-inline gap-1 rounded-full border border-destructive/50 px-2.5 py-0.5 text-xs font-medium text-destructive"><CircleX class="status-indicator size-3" aria-hidden="true" />{{ t('page.playground.color.error') }}</span>
        </div>
      </div>

      <p class="rounded-md bg-muted/50 px-base py-tight text-caption-muted">
        {{ t('page.playground.color.statusNote') }}
      </p>
    </section>

    <!-- 色板：四个语义色各自的 token 名和取色说明 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.color.swatchTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.color.swatchDesc') }}
        </p>
      </div>

      <div class="grid grid-cols-2 gap-base sm:grid-cols-4">
        <div class="col gap-tight rounded-lg border border-success/20 bg-success-subtle p-loose">
          <div class="size-7 rounded-full bg-success" />
          <p class="text-sm font-semibold text-success">
            {{ t('page.playground.color.success') }}
          </p>
          <p class="text-caption-muted">
            --success
          </p>
          <p class="text-label-muted">
            语义状态色
          </p>
        </div>
        <div class="col gap-tight rounded-lg border border-info/20 bg-info-subtle p-loose">
          <div class="size-7 rounded-full bg-info" />
          <p class="text-sm font-semibold text-info">
            {{ t('page.playground.color.info') }}
          </p>
          <p class="text-caption-muted">
            --info
          </p>
          <p class="text-label-muted">
            语义状态色
          </p>
        </div>
        <div class="col gap-tight rounded-lg border border-warning/20 bg-warning-subtle p-loose">
          <div class="size-7 rounded-full bg-warning" />
          <p class="text-sm font-semibold text-warning">
            {{ t('page.playground.color.warning') }}
          </p>
          <p class="text-caption-muted">
            --warning
          </p>
          <p class="text-label-muted">
            语义状态色
          </p>
        </div>
        <div class="col gap-tight rounded-lg border border-destructive/20 bg-destructive-subtle p-loose">
          <div class="size-7 rounded-full bg-destructive" />
          <p class="text-sm font-semibold text-destructive">
            {{ t('page.playground.color.error') }}
          </p>
          <p class="text-caption-muted">
            --destructive
          </p>
          <p class="text-label-muted">
            语义状态色
          </p>
        </div>
      </div>
    </section>
  </PageMain>
</template>
