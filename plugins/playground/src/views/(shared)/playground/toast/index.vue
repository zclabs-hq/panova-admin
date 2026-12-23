<script setup lang="ts">
import { PageMain, PageTitle } from '@panova/framework/components/page'
import { Button } from '@panova/ui/components/ui/button'
import { useI18n } from 'vue-i18n'
import { useToastPlayground } from './composables/useToastPlayground'

// 消息提示类型和高级用法演示页
defineOptions({ name: 'PlaygroundToast' })

const { t } = useI18n()

/** 提示调用、加载转成功和 Promise 演示操作 */
const { toast, handleLoadingToSuccess, handleTriggerAll, fakePromise } = useToastPlayground()
</script>

<template>
  <PageMain :fixed="false" class="col gap-shell">
    <PageTitle :title="t('route.playground.toast')" :description="t('page.playground.toast.subtitle')" />

    <!-- 基础类型：成功、信息、警告、错误、加载等 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.toast.variantTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.toast.variantDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button variant="outline" size="sm" @click="toast.message(t('page.playground.toast.normal'))">
          message
        </Button>
        <Button variant="outline" size="sm" @click="toast.success(t('page.playground.toast.done'))">
          success
        </Button>
        <Button variant="outline" size="sm" @click="toast.info(t('page.playground.toast.info'))">
          info
        </Button>
        <Button variant="outline" size="sm" @click="toast.warning(t('page.playground.toast.warning'))">
          warning
        </Button>
        <Button variant="outline" size="sm" @click="toast.error(t('page.playground.toast.error'))">
          error
        </Button>
        <Button variant="outline" size="sm" @click="toast.loading(t('page.playground.toast.loading'))">
          loading
        </Button>
      </div>
    </section>

    <!-- 常用配置：描述、位置、时长、操作按钮 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.toast.optionsTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.toast.optionsDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button
          variant="outline"
          size="sm"
          @click="toast.success(t('page.playground.toast.withDescription'), { description: t('page.playground.toast.description') })"
        >
          {{ t('page.playground.toast.withDescription') }}
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="toast.info(t('page.playground.toast.bottomRight'), { position: 'bottom-right' })"
        >
          {{ t('page.playground.toast.position') }}
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="toast.warning(t('page.playground.toast.expires'), { duration: 10000 })"
        >
          {{ t('page.playground.toast.duration') }}
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="
            toast.message(t('page.playground.toast.withAction'), {
              description: t('page.playground.toast.undoHint'),
              action: { label: t('page.playground.toast.undo'), onClick: () => toast.info(t('page.playground.toast.undone')) },
            })
          "
        >
          {{ t('page.playground.toast.action') }}
        </Button>
      </div>
    </section>

    <!-- 高级用法：加载转成功、跟随 promise、批量触发 -->
    <section class="col gap-base">
      <div class="col gap-1">
        <h2 class="text-title">
          {{ t('page.playground.toast.advancedTitle') }}
        </h2>
        <p class="text-description-muted">
          {{ t('page.playground.toast.advancedDesc') }}
        </p>
      </div>
      <div class="row flex-wrap gap-tight">
        <Button variant="outline" size="sm" @click="handleLoadingToSuccess">
          loading → success（3s）
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="
            toast.promise(fakePromise(true), {
              loading: t('page.playground.toast.running'),
              success: (res: string) => t('page.playground.toast.completed', { result: res }),
              error: (err: Error) => t('page.playground.toast.failedWithReason', { reason: err.message }),
            })
          "
        >
          {{ t('page.playground.toast.promiseSuccess') }}
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="
            toast.promise(fakePromise(false), {
              loading: t('page.playground.toast.running'),
              success: t('page.playground.toast.success'),
              error: (err: Error) => t('page.playground.toast.failedWithReason', { reason: err.message }),
            })
          "
        >
          {{ t('page.playground.toast.promiseFailure') }}
        </Button>
        <Button variant="outline" size="sm" @click="handleTriggerAll">
          {{ t('page.playground.toast.triggerAll') }}
        </Button>
        <Button variant="ghost" size="sm" @click="toast.dismiss()">
          {{ t('page.playground.toast.dismissAll') }}
        </Button>
      </div>
    </section>
  </PageMain>
</template>
