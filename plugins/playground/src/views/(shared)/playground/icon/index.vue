<script setup lang="ts">
import { Search } from '@lucide/vue'
import { EmptyState } from '@panova/framework/components/feedback'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { getIcon } from '@panova/ui/lib/icons'
import { useI18n } from 'vue-i18n'
import { useIconPlayground } from './composables/useIconPlayground'

// 图标库演示页，可搜索 lucide 图标并点击复制名称
defineOptions({ name: 'PlaygroundIcon' })

const { t } = useI18n()

/** 图标搜索、命中结果与复制 */
const { keyword, total, matchedNames, visibleNames, truncated, renderLimit, copyName } = useIconPlayground()
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.icon')" :description="t('page.playground.icon.subtitle')" />

    <section class="col gap-base">
      <div class="row-between flex-wrap gap-tight">
        <TextInput
          v-model="keyword"
          :placeholder="t('page.playground.icon.searchPlaceholder')"
          :aria-label="t('page.playground.icon.searchPlaceholder')"
          class="w-64"
        >
          <template #prefix>
            <Search class="size-4" aria-hidden="true" />
          </template>
        </TextInput>
        <span class="text-caption-muted">
          {{ truncated
            ? t('page.playground.icon.countTruncated', { count: matchedNames.length, limit: renderLimit })
            : t('page.playground.icon.count', { count: matchedNames.length, total }) }}
        </span>
      </div>

      <EmptyState v-if="visibleNames.length === 0" :text="t('page.playground.icon.empty')" />

      <!-- 图标网格：悬停显示完整名称，点击复制 -->
      <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-tight">
        <Button
          v-for="name in visibleNames"
          :key="name"
          type="button"
          variant="outline"
          size="sm"
          class="h-auto flex-col gap-tight px-tight py-base font-normal has-[>svg]:px-tight"
          :title="name"
          @click="copyName(name)"
        >
          <component :is="getIcon(name)" class="size-5" aria-hidden="true" />
          <span class="w-full truncate text-caption-muted">{{ name }}</span>
        </Button>
      </div>
    </section>
  </PageMain>
</template>
