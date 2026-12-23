<script setup lang="ts">
import { CheckIcon, DownloadIcon, PlusIcon, TrashIcon } from '@lucide/vue'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { useButtonPlayground } from './composables/useButtonPlayground'

// 按钮样式、尺寸、图标和状态的演示页
defineOptions({ name: 'PlaygroundButton' })

const { t } = useI18n()

/** 加载按钮的状态与演示操作 */
const { loading, handleLoading } = useButtonPlayground()
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.button')" :description="t('page.playground.button.subtitle')" />

    <!-- 样式变体 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.button.variantTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.button.variantDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button size="sm">
          Default
        </Button>
        <Button variant="secondary" size="sm">
          Secondary
        </Button>
        <Button variant="destructive" size="sm">
          Destructive
        </Button>
        <Button variant="outline" size="sm">
          Outline
        </Button>
        <Button variant="ghost" size="sm">
          Ghost
        </Button>
        <Button variant="link" size="sm">
          Link
        </Button>
      </div>
    </section>

    <!-- 尺寸 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.button.sizeTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.button.sizeDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button size="lg">
          Large
        </Button>
        <Button>Default</Button>
        <Button size="sm">
          Small
        </Button>
        <Button size="icon" aria-label="add">
          <PlusIcon aria-hidden="true" />
        </Button>
        <Button variant="outline" size="icon-sm" aria-label="check">
          <CheckIcon aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="icon-lg" aria-label="download">
          <DownloadIcon aria-hidden="true" />
        </Button>
      </div>
    </section>

    <!-- 带图标 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.button.iconTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.button.iconDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button size="sm">
          <PlusIcon aria-hidden="true" />
          新建
        </Button>
        <Button variant="outline" size="sm">
          <DownloadIcon aria-hidden="true" />
          导出
        </Button>
        <Button variant="destructive" size="sm">
          <TrashIcon aria-hidden="true" />
          删除
        </Button>
        <Button variant="ghost" size="sm">
          <CheckIcon aria-hidden="true" />
          确认
        </Button>
      </div>
    </section>

    <!-- 状态：禁用、加载中、外链跳转 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.button.stateTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.button.stateDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button size="sm" disabled>
          禁用
        </Button>
        <Button variant="secondary" size="sm" disabled>
          禁用（次要）
        </Button>
        <Button variant="outline" size="sm" disabled>
          <PlusIcon aria-hidden="true" />
          禁用 + 图标
        </Button>
        <LoadingButton size="sm" :loading="loading" @click="handleLoading">
          {{ loading ? '加载中...' : '点击加载' }}
        </LoadingButton>
        <Button as="a" href="https://lucide.dev" target="_blank" rel="noopener noreferrer" variant="link" size="sm">
          外链跳转 →
        </Button>
      </div>
    </section>
  </PageMain>
</template>
