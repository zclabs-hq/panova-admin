<script setup lang="ts">
import type { FilePageState } from '../composables/useFilePage'
import { HardDrive } from '@lucide/vue'
import { formatFileSize } from '@panova/utils/file'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 文件存储用量统计
defineOptions({ name: 'FileUsageSummary' })

/** 组件输入；使用页面已加载的统计，不另外请求 */
const props = defineProps<{
  /** 文件管理页的状态和操作 */
  ctx: FilePageState
}>()

const { t, locale } = useI18n()

/** 百分比按当前语言显示，最多保留一位小数 */
const percentFormatter = computed(() => new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 1 }))
</script>

<template>
  <section class="col gap-tight border-t pt-base" :aria-label="t('file.totalSize')" :aria-busy="props.ctx.overview.isFetching.value">
    <h3 class="row gap-tight text-title-compact">
      <HardDrive class="size-4 text-muted-foreground" aria-hidden="true" />
      {{ t('file.totalSize') }}
    </h3>
    <p v-if="props.ctx.overview.data.value == null" class="text-description-muted" role="status">
      {{ props.ctx.overview.isPending.value ? t('file.loading') : t('file.summaryUnavailable') }}
    </p>
    <template v-else>
      <div class="row-between flex-wrap gap-tight">
        <span class="text-xl font-semibold">{{ formatFileSize(props.ctx.usage.value.sizeBytes) }}</span>
        <span class="text-caption-muted">{{ t('file.fileCount', { count: props.ctx.usage.value.count }) }}</span>
      </div>
      <div class="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span
          v-for="group in props.ctx.typeUsage.value" :key="group.value"
          :class="group.colorClass"
          :style="{ width: `${group.ratio * 100}%` }"
        />
      </div>
      <dl class="col gap-tight py-tight" :aria-label="t('file.typeUsage')">
        <div v-for="group in props.ctx.typeUsage.value" :key="group.value" class="row-between gap-tight text-xs">
          <dt class="row gap-tight text-muted-foreground">
            <span class="size-1.5 shrink-0 rounded-full" :class="group.colorClass" aria-hidden="true" />
            {{ group.label }}
          </dt>
          <dd class="row gap-tight">
            <span>{{ formatFileSize(group.sizeBytes) }}</span>
            <span class="text-muted-foreground">{{ percentFormatter.format(group.ratio) }}</span>
          </dd>
        </div>
      </dl>
    </template>
    <p class="text-caption-muted">
      {{ t('file.currentOnly') }}
    </p>
  </section>
</template>
