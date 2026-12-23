<script setup lang="ts">
import { Inbox, SearchX } from '@lucide/vue'
import { EmptyState, LoadingBar, LoadingState } from '@panova/framework/components/feedback'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { useNavigation } from '@panova/framework/composables/useNavigation'
import { ROUTE_PATH } from '@panova/framework/constants'
import { Button } from '@panova/ui/components/ui/button'
import { Label } from '@panova/ui/components/ui/label'
import { Switch } from '@panova/ui/components/ui/switch'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useI18n } from 'vue-i18n'

/** 全屏错误页入口：错误码与路由地址 */
interface ErrorPageEntry {
  code: string
  path: string
}

// 反馈状态演示页，含空状态、骨架屏、重新加载和错误页
defineOptions({ name: 'PlaygroundFeedback' })

const { t } = useI18n()

const { navigateTo } = useNavigation()

/** 重新加载演示开关 */
const { state: reloading, setValue: setReloading } = useBoolean(true)

/** 全屏错误页，403 与 503 有独立路由，未匹配路径都落到 404 */
const ERROR_PAGES: readonly ErrorPageEntry[] = Object.freeze([
  { code: '403', path: ROUTE_PATH.FORBIDDEN },
  { code: '404', path: ROUTE_PATH.NOT_FOUND },
  { code: '503', path: ROUTE_PATH.SERVICE_UNAVAILABLE },
])

/**
 * 打开全屏错误页，页内的返回按钮可以回到这里
 * @param path 错误页路由地址
 */
function openErrorPage(path: string) {
  void navigateTo(path)
}
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.feedback')" :description="t('page.playground.feedback.subtitle')" />

    <!-- 空状态：默认高度与自定义高度、图标 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.feedback.emptyTitle') }}
      </h2>
      <div class="grid gap-base md:grid-cols-2">
        <EmptyState :text="t('common.empty')" class="h-40" :icon="Inbox" />
        <EmptyState :text="t('page.playground.feedback.emptyNoMatch')" class="h-40" :icon="SearchX" />
      </div>
    </section>

    <!-- 骨架屏：首次加载时按内容结构占位 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.feedback.skeletonTitle') }}
      </h2>
      <div class="grid gap-base md:grid-cols-2">
        <LoadingState :rows="4" class="rounded-lg border p-base" />
        <LoadingState kind="form" :rows="2" class="rounded-lg border p-base" />
      </div>
    </section>

    <!-- 重新加载：已有内容时顶边显示进度条，旧内容淡化保留 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.feedback.reloadTitle') }}
      </h2>
      <div class="row gap-tight">
        <Switch id="playground-reload-on" :model-value="reloading" @update:model-value="setReloading" />
        <Label for="playground-reload-on" class="cursor-pointer leading-normal">{{ t('page.playground.feedback.reloadShow') }}</Label>
      </div>
      <div class="relative overflow-hidden rounded-lg border">
        <LoadingBar v-if="reloading" />
        <div :class="cn('col gap-tight p-base transition-opacity duration-200', reloading && 'opacity-50 delay-150')">
          <div v-for="index in 4" :key="index" class="row-between gap-base border-b pb-tight last:border-b-0 last:pb-0">
            <span class="text-sm">{{ t('page.playground.feedback.reloadRow', { index }) }}</span>
            <span class="text-caption-muted">2026-10-0{{ index }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 错误页：全屏展示，页内按钮返回 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.feedback.errorTitle') }}
      </h2>
      <div class="row flex-wrap gap-tight">
        <Button v-for="entry in ERROR_PAGES" :key="entry.code" variant="outline" size="sm" @click="openErrorPage(entry.path)">
          {{ entry.code }}
        </Button>
      </div>
    </section>
  </PageMain>
</template>
