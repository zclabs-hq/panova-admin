<script setup lang="ts">
import { CloudOff, LoaderCircle } from '@lucide/vue'
import { PageMain } from '@panova/framework/components/page'
import { Button } from '@panova/ui/components/ui/button'
import { useViewport } from '@panova/utils/composables/useViewport'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MonitorCapacityCard from './components/MonitorCapacityCard.vue'
import MonitorDependenciesStrip from './components/MonitorDependenciesStrip.vue'
import MonitorHealthStrip from './components/MonitorHealthStrip.vue'
import MonitorInstancePicker from './components/MonitorInstancePicker.vue'
import MonitorInstanceRail from './components/MonitorInstanceRail.vue'
import MonitorJvmCard from './components/MonitorJvmCard.vue'
import MonitorRedisCard from './components/MonitorRedisCard.vue'
import MonitorRuntimeList from './components/MonitorRuntimeList.vue'
import MonitorSlowRoutes from './components/MonitorSlowRoutes.vue'
import MonitorSummaryBar from './components/MonitorSummaryBar.vue'
import MonitorTrendGrid from './components/MonitorTrendGrid.vue'
import { useMonitorOverview } from './composables/useMonitorOverview'

// 系统监控页，展示全部在线后端实例的健康状态和资源使用
defineOptions({ name: 'PlatformSystemMonitor' })

const { t } = useI18n()

/** 视口断点，窄屏改变布局结构 */
const { isCompact } = useViewport()

/** 概览轮询和实例选择 */
const ctx = useMonitorOverview()

/** 多于一个实例时才需要切换，单实例的运行信息放在标题栏 */
const hasManyInstances = computed(() => ctx.instances.value.length > 1)
</script>

<template>
  <PageMain class="gap-base overflow-y-auto">
    <template v-if="ctx.currentInstance.value && ctx.overview.value">
      <MonitorSummaryBar :ctx="ctx" :instance="ctx.currentInstance.value">
        <MonitorHealthStrip v-if="!hasManyInstances" :instance="ctx.currentInstance.value" :redis="ctx.overview.value.redis" />
      </MonitorSummaryBar>

      <MonitorDependenciesStrip
        v-if="ctx.overview.value.dependencies"
        :dependencies="ctx.overview.value.dependencies"
        :redis="ctx.overview.value.redis"
      />

      <div class="col flex-1 gap-base lg:flex-row">
        <MonitorInstanceRail v-if="hasManyInstances && !isCompact" :ctx="ctx" :instance="ctx.currentInstance.value" />
        <MonitorInstancePicker v-if="hasManyInstances && isCompact" :ctx="ctx" :instance="ctx.currentInstance.value" />

        <div class="@container col min-w-0 flex-1 gap-base">
          <MonitorHealthStrip
            v-if="hasManyInstances"
            class="display-card"
            :instance="ctx.currentInstance.value"
            :redis="ctx.overview.value.redis"
          />

          <div class="col flex-1 gap-base @5xl:flex-row">
            <div class="col min-w-0 flex-1 gap-base">
              <MonitorTrendGrid
                class="flex-1"
                :instance="ctx.currentInstance.value"
                :trend="ctx.currentTrend.value"
                :request-rate="ctx.currentRequestRate.value"
                :range="ctx.trendRange.value"
                :loading="ctx.trendLoading.value"
                @update:range="ctx.selectTrendRange"
              />
              <MonitorSlowRoutes :instance="ctx.currentInstance.value" />
            </div>

            <div class="grid grid-cols-1 gap-base @2xl:grid-cols-2 @5xl:flex @5xl:w-88 @5xl:shrink-0 @5xl:flex-col">
              <MonitorCapacityCard class="@5xl:flex-1" :instance="ctx.currentInstance.value" />
              <MonitorJvmCard :instance="ctx.currentInstance.value" />
              <MonitorRedisCard :redis="ctx.overview.value.redis" />
              <MonitorRuntimeList v-if="hasManyInstances && isCompact" class="rounded-lg surface-raised p-loose" :ctx="ctx" />
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 还没有数据时，失败和加载都只在页面中间提示；已有数据后刷新失败由标题栏提示，不再占用版面 -->
    <div v-else-if="ctx.hasError.value" class="state-fill-muted gap-base" role="alert">
      <span class="col items-center gap-tight">
        <CloudOff class="size-8" aria-hidden="true" />
        {{ t('page.system.monitor.loadFailed') }}
      </span>
      <Button size="sm" :disabled="ctx.loading.value" @click="ctx.refresh">
        {{ t('common.retry') }}
      </Button>
    </div>

    <p v-else-if="ctx.overview.value" class="state-fill-muted">
      {{ t('page.system.monitor.noInstances') }}
    </p>

    <div v-else class="state-fill-muted gap-tight" role="status">
      <LoaderCircle class="size-6 motion-safe:animate-spin" aria-hidden="true" />
      {{ t('page.system.monitor.loadingOverview') }}
    </div>
  </PageMain>
</template>
