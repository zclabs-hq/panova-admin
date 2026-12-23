<script setup lang="ts">
import type { TenantAggregateResult } from '@panova/framework/service/api'
import type { TenantModuleDistribution, UseTenantModuleReturn } from '../../composables/useTenantModule'
import { ChevronRight } from '@lucide/vue'
import { Button } from '@panova/ui/components/ui/button'
import { Progress } from '@panova/ui/components/ui/progress'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { getIcon } from '@panova/ui/lib/icons'
import { useI18n } from 'vue-i18n'
import TenantAdminCard from '../TenantAdminCard.vue'

// 租户详情的概览标签页：左边模块开通概况，右边业主卡
defineOptions({ name: 'TenantOverviewTab' })

const props = defineProps<{
  /** 租户、成员与管理员概览 */
  aggregate: TenantAggregateResult | undefined
  /** 概览数据是否正在加载 */
  loading: boolean
  /** 模块开通统计与选择能力 */
  module: UseTenantModuleReturn
  /** 当前身份是否允许代入业主 */
  canImpersonate: boolean
  /** 是否允许查看模块开通概况 */
  canViewModule: boolean
  /** 是否允许查看代入记录 */
  canViewImpersonation: boolean
}>()

const emit = defineEmits<{
  /** 打开代入记录标签页 */
  viewImpersonation: []
  /** 打开模块开通标签页 */
  viewModule: []
  /** 请求代入当前租户业主 */
  impersonateOwner: []
}>()

const { t } = useI18n()

/**
 * 一级模块的开通比例，下级为 0 时按 0 处理
 * @param row 概览中的一级模块分布行
 */
function moduleRatio(row: TenantModuleDistribution): number {
  return row.total === 0
    ? 0
    : Math.round((row.selected / row.total) * 100)
}

/**
 * 将一级模块下的子模块名称拼成概览摘要文本
 * @param row 概览中的一级模块分布行
 */
function moduleSummary(row: TenantModuleDistribution): string {
  return row.modules.length > 0
    ? row.modules.join(t('common.listSeparator'))
    : t('page.system.tenant.moduleSummaryEmpty')
}
</script>

<template>
  <div class="@container h-full overflow-auto">
    <!-- 加载中显示骨架 -->
    <template v-if="props.loading && !props.aggregate">
      <div class="col gap-base xl:min-h-full">
        <div
          class="grid items-start gap-tight xl:flex-1 xl:items-stretch"
          :class="props.canViewModule && 'xl:grid-cols-[minmax(0,3fr)_minmax(22rem,2fr)]'"
        >
          <div v-if="props.canViewModule" class="col gap-tight">
            <Skeleton class="h-8 w-56" />
            <Skeleton v-for="n in 4" :key="n" class="h-10 rounded-md" />
          </div>
          <Skeleton class="min-h-64 rounded-md" />
        </div>
      </div>
    </template>

    <!-- 数据加载后：左侧为模块开通概况，右侧为业主卡 -->
    <template v-else-if="props.aggregate">
      <div class="col gap-base xl:min-h-full">
        <!-- 双栏时撑满剩余高度，单栏时按内容排列；两张卡片间距与详情页其他区块一致 -->
        <div
          class="grid items-start gap-tight xl:flex-1 xl:items-stretch"
          :class="props.canViewModule && 'xl:grid-cols-[minmax(0,3fr)_minmax(22rem,2fr)]'"
        >
          <!-- 一级模块从顶部依次排列，行高不随面板拉伸 -->
          <section v-if="props.canViewModule" class="col min-w-0 gap-tight rounded-md surface-raised p-base">
            <div class="row-between gap-base">
              <h2 class="text-title">
                {{ t('page.system.tenant.moduleOverviewTitle') }}
              </h2>
              <Button
                type="button"
                variant="link"
                size="sm"
                class="h-auto shrink-0 p-0 align-baseline text-xs font-normal"
                @click="emit('viewModule')"
              >
                {{ t('page.system.tenant.viewAllModules') }}
                <ChevronRight class="size-3.5" aria-hidden="true" />
              </Button>
            </div>

            <div v-if="props.module.moduleDistribution.value.length === 0" class="state-empty-muted">
              {{ t('page.system.tenant.moduleEmpty') }}
            </div>

            <div v-else class="col">
              <div
                v-for="row in props.module.moduleDistribution.value"
                :key="row.id"
                class="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-tight rounded-md p-tight transition-colors hover:bg-accent"
              >
                <component :is="getIcon(row.icon)" class="size-5 justify-self-center text-foreground/70" aria-hidden="true" />
                <div class="col min-w-0 gap-1">
                  <div class="row-between min-w-0 gap-base">
                    <div class="row max-w-1/2 min-w-0 shrink-0 gap-tight">
                      <p class="truncate text-sm font-medium">
                        {{ row.name }}
                      </p>
                      <span class="shrink-0 text-caption-muted">
                        {{ row.selected }} / {{ row.total }}
                      </span>
                    </div>
                    <p class="min-w-0 truncate text-right text-caption-muted">
                      {{ moduleSummary(row) }}
                    </p>
                  </div>
                  <Progress :model-value="moduleRatio(row)" class="h-1" :aria-label="row.name" />
                </div>
              </div>
            </div>
          </section>

          <TenantAdminCard
            :admin="props.aggregate.admin"
            :tenant="props.aggregate.tenant"
            :can-impersonate="props.canImpersonate"
            :can-view-impersonation="props.canViewImpersonation"
            @view-impersonation="emit('viewImpersonation')"
            @impersonate="emit('impersonateOwner')"
          />
        </div>
      </div>
    </template>

    <!-- 未选择租户时的占位 -->
    <div v-else class="state-fill-muted state-dashed-muted">
      {{ t('page.system.tenant.noTenantSelected') }}
    </div>
  </div>
</template>
