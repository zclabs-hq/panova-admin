<script setup lang="ts">
interface Props {
  /** 按展示顺序排列的指标 */
  stats: readonly {
    key: string
    label: string
    value: string
    hint?: string
    toneClass?: string
  }[]
}

// 平台首页指标网格，随卡片宽度排列为两列或四列
defineOptions({ name: 'PlatformKpiGrid' })

const props = defineProps<Props>()
</script>

<template>
  <div class="@container">
    <dl class="grid grid-cols-2 gap-base border-t pt-base @xl:grid-cols-4">
      <div
        v-for="stat in props.stats"
        :key="stat.key"
        class="col min-w-0 gap-tight"
      >
        <dt class="text-description-muted">
          {{ stat.label }}
        </dt>
        <dd class="col gap-0.5">
          <p class="text-2xl leading-none font-semibold" :class="stat.toneClass">
            {{ stat.value }}
          </p>
          <p v-if="stat.hint" class="text-caption-muted">
            {{ stat.hint }}
          </p>
        </dd>
      </div>
    </dl>
  </div>
</template>
