<script setup lang="ts">
import type { UseRecycleBinPageReturn } from '../composables/useRecycleBinPage'
import { FormSheet } from '@panova/framework/components/form'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { BADGE_BASE_CLASS, TONE_CLASS } from '@panova/ui/lib/tone'
import { toDisplayText } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatRecycleBinSummaryEntries, formatRecycleBinTarget } from '../shared'

/** 快照预览抽屉接收共享页面上下文 */
interface Props {
  /** 回收站页面上下文 */
  ctx: UseRecycleBinPageReturn
}

// 回收站记录删除快照只读预览抽屉，展示基础信息、删除与恢复轨迹及关键业务摘要
defineOptions({ name: 'RecycleBinSnapshotSheet' })

const props = defineProps<Props>()

const { t } = useI18n()

/** 当前预览记录 */
const record = computed(() => props.ctx.activeRecord.value)

/** 抽屉标题 */
const title = computed(() => record.value
  ? `${t('page.system.recycleBin.snapshotTitle')} · ${formatRecycleBinTarget(record.value)}`
  : t('page.system.recycleBin.snapshotTitle'))

/** 展开后的摘要键值列表 */
const summaryEntries = computed(() => formatRecycleBinSummaryEntries(record.value?.snapshotSummary ?? null))
</script>

<template>
  <FormSheet
    :open="props.ctx.snapshotSheetOpen.value"
    :title="title"
    :description="t('page.system.recycleBin.snapshotDesc')"
    width="lg"
    hide-footer
    @update:open="props.ctx.handleSnapshotSheetOpenChange"
  >
    <div v-if="record" class="col gap-loose">
      <!-- 基础信息 -->
      <section class="col gap-base rounded-lg surface-raised p-base">
        <div class="row-between gap-base">
          <h3 class="text-title-sm">
            {{ t('page.system.recycleBin.sectionBasic') }}
          </h3>
          <span :class="[BADGE_BASE_CLASS, props.ctx.statusDict.colorClass(record.status)]">
            {{ props.ctx.statusDict.label(record.status) }}
          </span>
        </div>

        <dl class="grid gap-base text-sm sm:grid-cols-2">
          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.bizType') }}
            </dt>
            <dd>
              <span :class="[BADGE_BASE_CLASS, record.handlerAvailable ? TONE_CLASS.primary : TONE_CLASS.muted]">
                {{ record.bizTypeLabel || record.bizType }}
              </span>
            </dd>
          </div>

          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.bizId') }}
            </dt>
            <dd class="break-all">
              {{ toDisplayText(record.bizId) }}
            </dd>
          </div>

          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.bizNo') }}
            </dt>
            <dd class="wrap-break-word">
              {{ toDisplayText(record.bizNo) }}
            </dd>
          </div>

          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.bizTitle') }}
            </dt>
            <dd class="wrap-break-word">
              {{ toDisplayText(record.bizTitle) }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- 删除与恢复时间线 -->
      <section class="col gap-base rounded-lg surface-raised p-base">
        <h3 class="text-title-sm">
          {{ t('page.system.recycleBin.sectionLifecycle') }}
        </h3>

        <dl class="grid gap-base text-sm sm:grid-cols-2">
          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.deletedBy') }}
            </dt>
            <dd>{{ toDisplayText(record.deletedByName) }}</dd>
          </div>

          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.deletedAt') }}
            </dt>
            <dd>{{ formatDisplayDateTime(record.deletedAt) }}</dd>
          </div>

          <div class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.expireAt') }}
            </dt>
            <dd>
              {{ record.expireAt ? formatDisplayDateTime(record.expireAt) : t('page.system.recycleBin.permanent') }}
            </dd>
          </div>

          <div v-if="record.restoredAt" class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.restoredAt') }}
            </dt>
            <dd>{{ formatDisplayDateTime(record.restoredAt) }}</dd>
          </div>

          <div v-if="record.restoredByName" class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ t('page.system.recycleBin.restoredBy') }}
            </dt>
            <dd>{{ toDisplayText(record.restoredByName) }}</dd>
          </div>
        </dl>
      </section>

      <!-- 删除快照摘要 -->
      <section class="col gap-base rounded-lg surface-raised p-base">
        <h3 class="text-title-sm">
          {{ t('page.system.recycleBin.sectionSummary') }}
        </h3>

        <dl v-if="summaryEntries.length > 0" class="grid gap-base text-sm sm:grid-cols-2">
          <div v-for="entry in summaryEntries" :key="entry.key" class="col gap-0.5">
            <dt class="text-caption-muted">
              {{ entry.key }}
            </dt>
            <dd class="wrap-break-word">
              {{ entry.value }}
            </dd>
          </div>
        </dl>

        <p v-else class="text-description-muted">
          {{ t('page.system.recycleBin.summaryEmpty') }}
        </p>
      </section>
    </div>
  </FormSheet>
</template>
