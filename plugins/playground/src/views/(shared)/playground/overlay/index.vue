<script setup lang="ts">
import { MessageSquareExclamationPoint, PanelRight, SquareStack, Trash } from '@lucide/vue'
import { ConfirmDialog, ConfirmPopover, FormDialog, FormSheet } from '@panova/framework/components/form'
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { PeekCard } from '@panova/ui/components/ui-ext/peek-card'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { ARROW_SIDES, DIALOG_WIDTHS, SHEET_WIDTHS, useOverlayPlayground } from './composables/useOverlayPlayground'

// 弹层与确认演示页，含两种确认方式和抽屉、弹窗的宽度预设
defineOptions({ name: 'PlaygroundOverlay' })

const { t } = useI18n()

/** 各弹层的开关、宽度与确认回调 */
const {
  confirmOpen,
  confirmLoading,
  handleOpenConfirmDialog,
  handleConfirm,
  handleConfirmPopover,
  sheetOpen,
  sheetWidth,
  handleOpenSheet,
  dialogOpen,
  dialogWidth,
  handleOpenDialog,
} = useOverlayPlayground()
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.overlay')" :description="t('page.playground.overlay.subtitle')" />

    <!-- 确认方式：弹窗用于菜单项和需要说明的操作，气泡用于行内按钮 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.overlay.confirmTitle') }}
      </h2>
      <div class="grid gap-base md:grid-cols-2">
        <div class="col gap-base rounded-lg border p-loose">
          <div class="col gap-tight">
            <div class="row gap-tight">
              <MessageSquareExclamationPoint class="size-4 text-primary" aria-hidden="true" />
              <span class="text-title-compact">ConfirmDialog</span>
            </div>
            <p class="text-description-muted">
              {{ t('page.playground.overlay.dialogUsage') }}
            </p>
          </div>
          <Button class="self-start" variant="destructive" size="sm" @click="handleOpenConfirmDialog">
            <Trash class="size-4" aria-hidden="true" />
            {{ t('common.delete') }}
          </Button>
        </div>
        <div class="col gap-base rounded-lg border p-loose">
          <div class="col gap-tight">
            <div class="row gap-tight">
              <MessageSquareExclamationPoint class="size-4 text-primary" aria-hidden="true" />
              <span class="text-title-compact">ConfirmPopover</span>
            </div>
            <p class="text-description-muted">
              {{ t('page.playground.overlay.popoverUsage') }}
            </p>
          </div>
          <ConfirmPopover
            :message="t('page.playground.overlay.confirmMessage')"
            :on-confirm="handleConfirmPopover"
            :ok-text="t('common.delete')"
            align="start"
          >
            <Button class="self-start" variant="destructive" size="sm">
              <Trash class="size-4" aria-hidden="true" />
              {{ t('common.delete') }}
            </Button>
          </ConfirmPopover>
        </div>
      </div>
    </section>

    <!-- 抽屉宽度：按字段多少和是否带表格选择预设 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.overlay.sheetTitle') }}
      </h2>
      <div class="row flex-wrap gap-tight">
        <Button v-for="width in SHEET_WIDTHS" :key="width" variant="outline" size="sm" @click="handleOpenSheet(width)">
          <PanelRight class="size-4" aria-hidden="true" />
          {{ width }}
        </Button>
      </div>
    </section>

    <!-- 弹窗宽度：字段少、内容短时使用 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.overlay.dialogTitle') }}
      </h2>
      <div class="row flex-wrap gap-tight">
        <Button v-for="width in DIALOG_WIDTHS" :key="width" variant="outline" size="sm" @click="handleOpenDialog(width)">
          <SquareStack class="size-4" aria-hidden="true" />
          {{ width }}
        </Button>
      </div>
    </section>

    <!-- 带箭头的浮层：四个方向各放一张卡片，核对箭头方向和边框衔接 -->
    <section class="col gap-base">
      <h2 class="text-title">
        {{ t('page.playground.overlay.arrowTitle') }}
      </h2>
      <div class="row flex-wrap gap-tight">
        <PeekCard v-for="side in ARROW_SIDES" :key="side" :side="side" class="w-60">
          <template #trigger>
            <Button variant="outline" size="sm">
              {{ t(`page.playground.overlay.arrowSide.${side}`) }}
            </Button>
          </template>
          <p class="text-description-muted">
            {{ t('page.playground.overlay.arrowPreview', { side: t(`page.playground.overlay.arrowSide.${side}`) }) }}
          </p>
        </PeekCard>
      </div>
    </section>

    <ConfirmDialog
      v-model:open="confirmOpen"
      :title="t('common.delete')"
      :message="t('page.playground.overlay.confirmMessage')"
      :loading="confirmLoading"
      :ok-text="t('common.delete')"
      @confirm="handleConfirm"
    />

    <FormSheet
      v-model:open="sheetOpen"
      :title="t('page.playground.overlay.sheetPreview', { width: sheetWidth })"
      :width="sheetWidth"
      @submit="sheetOpen = false"
    >
      <p class="text-description-muted">
        {{ t(`page.playground.overlay.sheetWidth.${sheetWidth}`) }}
      </p>
    </FormSheet>

    <FormDialog
      v-model:open="dialogOpen"
      :title="t('page.playground.overlay.dialogPreview', { width: dialogWidth })"
      :width="dialogWidth"
      @submit="dialogOpen = false"
    >
      <p class="text-description-muted">
        {{ t(`page.playground.overlay.dialogWidth.${dialogWidth}`) }}
      </p>
    </FormDialog>
  </PageMain>
</template>
