<script setup lang="ts">
import { ChevronLeft, ChevronRight, Megaphone, Pin } from '@lucide/vue'
import { MessagePriorityTag } from '@panova/framework/components/message'
import { useAnnouncementBanner } from '@panova/framework/composables/business'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE } from '@panova/framework/enums'
import { formatDateTime, MONTH_DAY_MINUTE_FORMAT } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { cn } from '@panova/ui/lib/cn'
import { BADGE_BASE_CLASS } from '@panova/ui/lib/tone'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

// 顶部公告依次显示栏目、紧急程度、平台来源、标题和发布时间，切换时像跑马灯一样上下滚动；切换按钮和序号靠右，平台和租户布局共用
defineOptions({ name: 'AnnouncementBanner' })

const { t } = useI18n()

/** 栏目沿用公告栏目字典 */
const sections = useDict(DICT_TYPE.ANNOUNCEMENT_SECTION)

/** 横幅公告和操作 */
const { banner, index, count, direction, step, view } = useAnnouncementBanner(useTemplateRef<HTMLElement>('bannerRoot'))

/** 下一条从下方滚入、当前条向上滚出，上一条反过来；系统开启减少动态效果时直接切换 */
const scroll = computed(() => direction.value === 1
  ? { enterFrom: 'translate-y-full opacity-0', leaveTo: '-translate-y-full opacity-0' }
  : { enterFrom: '-translate-y-full opacity-0', leaveTo: 'translate-y-full opacity-0' })
</script>

<template>
  <div
    v-if="banner"
    ref="bannerRoot"
    role="region"
    :aria-label="t('shell.announcement.label')"
    class="mx-tight mt-tight row min-h-control min-w-0 shrink-0 flex-wrap gap-x-tight gap-y-0.5 rounded-md border border-info/20 bg-info-subtle px-tight py-0.5 text-xs text-info"
  >
    <PlainButton
      class="row min-h-control min-w-0 flex-1 basis-40 gap-tight rounded-sm text-left"
      :title="banner.title"
      @click="view(banner)"
    >
      <Megaphone class="size-3.5 shrink-0" aria-hidden="true" />
      <!-- 只有公告内容滚动，图标和右侧按钮保持不动 -->
      <span class="relative row h-control min-w-0 flex-1 overflow-hidden">
        <Transition
          enter-active-class="transition duration-300 ease-out motion-reduce:transition-none"
          :enter-from-class="scroll.enterFrom"
          leave-active-class="absolute inset-0 transition duration-300 ease-in motion-reduce:transition-none"
          :leave-to-class="scroll.leaveTo"
        >
          <span :key="banner.id" class="row h-control min-w-0 flex-1 gap-tight">
            <span class="max-w-28 shrink-0 truncate font-medium">
              {{ sections.label(banner.sectionCode, t('shell.announcement.label')) }}
            </span>
            <span class="h-3 shrink-0 border-l border-info/30" aria-hidden="true" />
            <MessagePriorityTag :priority="banner.urgency" class="shrink-0 py-0" />
            <span v-if="banner.platform" :class="cn(BADGE_BASE_CLASS, 'shrink-0 bg-background/60 py-0')">
              {{ t('notification.announcement.platform') }}
            </span>
            <Pin v-if="banner.top" class="size-3 shrink-0" :aria-label="t('notification.pinned')" />
            <span class="min-w-0 truncate font-medium">{{ banner.title }}</span>
            <time :datetime="banner.publishedAt" :title="formatDateTime(banner.publishedAt)" class="shrink-0 opacity-70">
              {{ formatDateTime(banner.publishedAt, MONTH_DAY_MINUTE_FORMAT) }}
            </time>
          </span>
        </Transition>
      </span>
    </PlainButton>
    <!-- 多条时可前后切换并显示序号，与公告弹窗一致 -->
    <div v-if="count > 1" class="ml-auto row-inline shrink-0 gap-1">
      <ActionIconButton :label="t('shell.announcement.previous')" @click="step(-1)">
        <ChevronLeft class="size-3.5" aria-hidden="true" />
      </ActionIconButton>
      <span
        class="min-w-9 text-center"
        :aria-label="t('shell.announcement.position', { index: index + 1, count })"
      ><span class="font-medium">{{ index + 1 }}</span><span class="opacity-70"> / {{ count }}</span></span>
      <ActionIconButton :label="t('shell.announcement.next')" @click="step(1)">
        <ChevronRight class="size-3.5" aria-hidden="true" />
      </ActionIconButton>
    </div>
  </div>
</template>
