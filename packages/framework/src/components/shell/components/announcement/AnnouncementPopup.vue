<script setup lang="ts">
import type { AnnouncementBoardResult } from '@panova/framework/service/api'
import { ChevronLeft, ChevronRight, CircleCheck, ExternalLink } from '@lucide/vue'
import { MESSAGE_FRAME_SANDBOX, useAnnouncementPopup, useMessageFrameDocument } from '@panova/framework/composables/business'
import { formatDisplayDateTime } from '@panova/framework/lib/dayjs'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { Button } from '@panova/ui/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { DISPLAY_META_SEPARATOR, joinDisplayParts } from '@panova/utils/display'
import { computed, defineAsyncComponent, ref, shallowRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'

// 公告弹窗：登录或刷新页面后把需要关注的公告放在一个弹窗里，多条时可前后切换，关闭即全部关闭；需要回执的公告提供“已阅读并知悉”
defineOptions({ name: 'AnnouncementPopup' })

const { t } = useI18n()

/** 当前弹出的公告和操作 */
const popup = useAnnouncementPopup()

/** 弹窗外框在第一次有公告要弹时才下载，表单组件不随外壳进入首屏 */
const FormDialog = defineAsyncComponent(() => import('@panova/framework/components/form').then(module => module.FormDialog))

/** 弹窗是否已挂载；第一次弹出后保持挂载，关闭时仍有收起动画 */
const { state: dialogMounted, setTrue: mountDialog } = useBoolean()

watch(() => popup.open.value, (open) => {
  if (open)
    mountDialog()
}, { immediate: true })

/** 弹窗显示的内容 */
interface PopupView {
  /** 当前公告 */
  announcement: Nullable<AnnouncementBoardResult>
  /** 当前是第几条，从 0 开始 */
  index: number
  /** 本轮公告条数 */
  count: number
  /** 当前公告是否等待回执 */
  receiptPending: boolean
  /** 关闭按钮文案 */
  closeLabel: string
}

/**
 * 关闭按钮一次关闭本轮全部公告，文案按条数和是否还有未回执的公告区分
 *
 * @returns 关闭按钮文案
 */
function currentCloseLabel() {
  if (popup.count.value > 1) {
    return popup.anyReceiptPending.value
      ? t('shell.announcement.laterAll')
      : t('shell.announcement.closeAll')
  }
  return popup.receiptPending.value
    ? t('shell.announcement.later')
    : t('common.close')
}

/** 弹窗内容；关闭后公告列表立即清空，这里保留最后一帧，淡出动画期间弹窗不会变空、缩成一条 */
const view = shallowRef<PopupView>({
  announcement: null,
  index: 0,
  count: 0,
  receiptPending: false,
  closeLabel: '',
})

// 只在打开时同步最新内容
watchEffect(() => {
  if (popup.open.value) {
    view.value = {
      announcement: popup.current.value,
      index: popup.index.value,
      count: popup.count.value,
      receiptPending: popup.receiptPending.value,
      closeLabel: currentCloseLabel(),
    }
  }
})

/** 当前公告 */
const announcement = computed(() => view.value.announcement)

/** 正文文档，跟随当前主题；弹窗本身已是容器，正文不再加边框，去掉内边距与标题左缘对齐 */
const htmlDocument = useMessageFrameDocument(() => announcement.value?.content, { flush: true })

/** 发布信息 */
const meta = computed(() => {
  const value = announcement.value

  if (!value) {
    return ''
  }
  return joinDisplayParts([
    value.publishDeptName,
    formatDisplayDateTime(value.publishedAt),
  ])
})

/** 正在读取的切换方向，对应箭头显示加载中；0 表示没有在切换 */
const stepping = ref<-1 | 0 | 1>(0)

/**
 * 切换公告；新公告读取期间，被点击的箭头显示加载中
 *
 * @param offset 前一条为 -1，后一条为 1
 */
async function handleStep(offset: -1 | 1) {
  stepping.value = offset
  try {
    await popup.step(offset)
  }
  finally {
    stepping.value = 0
  }
}

/**
 * 弹窗被关闭时，本轮公告一并稍后处理
 *
 * @param value 目标打开状态
 */
function handleOpenChange(value: boolean) {
  if (!value) {
    popup.close()
  }
}
</script>

<template>
  <FormDialog
    v-if="dialogMounted"
    :open="popup.open.value"
    :title="announcement?.title ?? ''"
    :description="meta"
    width="lg"
    :hide-footer="!announcement"
    :auto-focus="false"
    @update:open="handleOpenChange"
  >
    <template v-if="announcement && view.receiptPending" #description>
      <span>{{ meta }}{{ meta ? DISPLAY_META_SEPARATOR : '' }}</span>
      <span class="text-warning">
        <template v-if="announcement.receiptDeadline">
          {{ t('notification.announcement.receiptDeadline', { time: formatDisplayDateTime(announcement.receiptDeadline) }) }}
        </template>
        <template v-else>
          {{ t('notification.announcement.receiptPending') }}
        </template>
      </span>
    </template>

    <!-- 跳到我的消息的入口放在右上角，与关闭按钮并排 -->
    <template #header-actions>
      <Tooltip v-if="announcement">
        <TooltipTrigger as-child>
          <ActionIconButton
            :label="t('shell.announcement.viewAll')"
            :tooltip="false"
            :tight="false"
            class="text-muted-foreground"
            @click="popup.viewInMessages"
          >
            <ExternalLink aria-hidden="true" />
          </ActionIconButton>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {{ t('shell.announcement.viewAll') }}
        </TooltipContent>
      </Tooltip>
    </template>

    <!-- 切换公告时正文淡入，提示内容已换成另一条 -->
    <div v-if="announcement" :key="announcement.id" class="col animate-in gap-base duration-200 fade-in motion-reduce:animate-none">
      <iframe
        :srcdoc="htmlDocument"
        :title="announcement.title"
        :sandbox="MESSAGE_FRAME_SANDBOX"
        class="h-80 w-full"
      />
    </div>

    <template v-if="announcement" #footer>
      <div v-if="view.count > 1" class="mr-auto row-inline gap-1 text-sm">
        <ActionIconButton
          :label="t('shell.announcement.previous')"
          :tight="false"
          variant="ghost"
          :loading="stepping === -1"
          :disabled="popup.busy.value || view.index === 0"
          @click="handleStep(-1)"
        >
          <ChevronLeft aria-hidden="true" />
        </ActionIconButton>
        <span
          class="min-w-14 text-center"
          :aria-label="t('shell.announcement.position', { index: view.index + 1, count: view.count })"
        ><span class="font-medium text-foreground">{{ view.index + 1 }}</span><span class="text-muted-foreground"> / {{ view.count }}</span></span>
        <ActionIconButton
          :label="t('shell.announcement.next')"
          :tight="false"
          variant="ghost"
          :loading="stepping === 1"
          :disabled="popup.busy.value || view.index >= view.count - 1"
          @click="handleStep(1)"
        >
          <ChevronRight aria-hidden="true" />
        </ActionIconButton>
      </div>
      <Button type="button" variant="ghost" size="sm" :disabled="popup.busy.value" @click="popup.close">
        {{ view.closeLabel }}
      </Button>
      <LoadingButton
        v-if="view.receiptPending"
        size="sm"
        :loading="popup.busy.value && stepping === 0"
        :disabled="popup.busy.value"
        @click="popup.submitReceipt"
      >
        <template #icon>
          <CircleCheck aria-hidden="true" />
        </template>
        {{ t('notification.announcement.receipt') }}
      </LoadingButton>
    </template>
  </FormDialog>
</template>
