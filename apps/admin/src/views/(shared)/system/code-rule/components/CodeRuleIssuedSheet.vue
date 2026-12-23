<script setup lang="ts">
import type { CodeSequenceResult } from '@panova/framework/service/api'
import type { UseCodeRuleIssuedReturn } from '../composables/useCodeRuleIssued'
import { Hash, RefreshCw, Search } from '@lucide/vue'
import { FormSheet } from '@panova/framework/components/form'
import { AsidePagination } from '@panova/framework/components/page'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { joinDisplayParts } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 生成记录抽屉：上方每个计数键一行，显示已用到的流水值和下一个编号，可从这里调整流水值；下方按发出时间倒序列出已发编号，可按编号搜索
defineOptions({ name: 'CodeRuleIssuedSheet' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 调整当前规则的流水值 */
  adjustSequence: []
}>()

interface Props {
  /** 生成记录状态 */
  issued: UseCodeRuleIssuedReturn
}

const { t } = useI18n()

/** 有调整权限时，没有计数也显示当前计数区，可以预设流水值 */
const canAdjustSequence = useAuthStore().hasPerm('sys:code-rule:sequence')

/** 抽屉标题带规则名称 */
const title = computed(() => t('page.system.codeRule.issued.title', { name: props.issued.rule.value?.displayName ?? '' }))

/** 有搜索关键字时，空列表提示没有匹配结果 */
const emptyText = computed(() => t(props.issued.keyword.value.trim()
  ? 'page.system.codeRule.issued.emptySearch'
  : 'page.system.codeRule.issued.empty'))

/**
 * 计数键的说明：周期值和各维度值；规则不按周期和维度分开计数时只有一个计数
 *
 * @param row 计数行
 * @returns 说明文字
 */
function counterLabel(row: CodeSequenceResult): string {
  const parts: string[] = []

  if (row.periodValue) {
    parts.push(t('page.system.codeRule.issued.period', { value: row.periodValue }))
  }
  for (const [code, value] of Object.entries(row.dimensions)) {
    parts.push(`${props.issued.dimensionLabel(code)} ${value}`)
  }
  return parts.length > 0
    ? joinDisplayParts(parts)
    : t('page.system.codeRule.issued.single')
}
</script>

<template>
  <FormSheet
    :open="props.issued.open.value"
    :title="title"
    :description="t('page.system.codeRule.issued.description')"
    hide-footer
    @update:open="open => !open && props.issued.handleCloseSheet()"
  >
    <div class="col h-full min-h-0 gap-base">
      <!-- 当前计数：最近使用的在前，周期多时限制高度 -->
      <section v-if="props.issued.sequences.value.length > 0 || canAdjustSequence" class="col shrink-0 gap-tight">
        <div class="row-between shrink-0 gap-tight">
          <h3 class="text-title-compact">
            {{ t('page.system.codeRule.issued.counters') }}
          </h3>
          <Button v-if="canAdjustSequence" size="sm" @click="emit('adjustSequence')">
            <Hash class="size-4" aria-hidden="true" />
            {{ t('page.system.codeRule.sequence.action') }}
          </Button>
        </div>
        <p v-if="props.issued.sequences.value.length === 0" class="text-description-muted">
          {{ t('page.system.codeRule.sequence.empty') }}
        </p>
        <ul v-else class="col max-h-40 divide-y overflow-auto rounded-md border">
          <li
            v-for="row in props.issued.sequences.value"
            :key="`${row.periodValue}|${JSON.stringify(row.dimensions)}`"
            class="row flex-wrap gap-x-base gap-y-1 px-base py-tight text-sm"
          >
            <span class="min-w-0 flex-1 truncate text-muted-foreground">{{ counterLabel(row) }}</span>
            <span class="shrink-0">
              {{ t('page.system.codeRule.issued.currentValue', { value: row.currentValue }) }}
            </span>
            <span v-if="row.nextCode" class="row-inline shrink-0 gap-tight">
              <span class="text-muted-foreground">{{ t('page.system.codeRule.issued.nextCode') }}</span>
              <span class="font-mono">{{ row.nextCode }}</span>
            </span>
          </li>
        </ul>
      </section>

      <!-- 已发编号：最近发出的在前 -->
      <section class="col min-h-0 flex-1 gap-tight">
        <div class="row shrink-0 gap-tight">
          <h3 class="text-title-compact">
            {{ t('page.system.codeRule.issued.list') }}
          </h3>
          <TextInput
            :model-value="props.issued.keyword.value"
            :placeholder="t('page.system.codeRule.issued.search')"
            :aria-label="t('page.system.codeRule.issued.search')"
            class="ml-auto w-56"
            @update:model-value="(v) => props.issued.setKeyword(String(v ?? ''))"
          >
            <template #prefix>
              <Search class="size-4" aria-hidden="true" />
            </template>
          </TextInput>
          <ActionIconButton
            :label="t('common.refresh')"
            :tight="false"
            variant="ghost"
            :loading="props.issued.loading.value"
            @click="props.issued.refresh()"
          >
            <RefreshCw aria-hidden="true" />
          </ActionIconButton>
        </div>
        <ul class="col min-h-0 flex-1 divide-y overflow-auto rounded-md border">
          <li
            v-for="row in props.issued.rows.value"
            :key="row.codeValue"
            class="row-between gap-base px-base py-tight text-sm"
          >
            <span class="min-w-0 truncate font-mono" :title="row.codeValue">{{ row.codeValue }}</span>
            <time class="shrink-0 text-muted-foreground" :datetime="row.issuedAt">
              {{ formatDisplayDateTime(row.issuedAt) }}
            </time>
          </li>
          <li
            v-if="props.issued.rows.value.length === 0 && !props.issued.loading.value"
            class="row-center flex-1 px-base py-loose text-description-muted"
          >
            {{ emptyText }}
          </li>
        </ul>
        <AsidePagination
          class="shrink-0"
          :page-state="props.issued.pageState.value"
          :loading="props.issued.loading.value"
          :total-label="t('page.system.codeRule.issued.count', { count: props.issued.pageState.value.total })"
          @page-change="props.issued.handlePageChange"
          @page-size-change="props.issued.handlePageSizeChange"
        />
      </section>
    </div>
  </FormSheet>
</template>
