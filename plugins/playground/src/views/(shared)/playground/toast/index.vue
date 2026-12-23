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
        <Button variant="outline" size="sm" @click="toast.message('这是一条普通消息')">
          message
        </Button>
        <Button variant="outline" size="sm" @click="toast.success('操作成功')">
          success
        </Button>
        <Button variant="outline" size="sm" @click="toast.info('信息提示')">
          info
        </Button>
        <Button variant="outline" size="sm" @click="toast.warning('注意警告')">
          warning
        </Button>
        <Button variant="outline" size="sm" @click="toast.error('操作失败')">
          error
        </Button>
        <Button variant="outline" size="sm" @click="toast.loading('加载中...')">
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
          @click="toast.success('带描述', { description: '附加的说明文字，支持多行内容显示' })"
        >
          带描述
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="toast.info('右下角显示', { position: 'bottom-right' })"
        >
          覆盖 position
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="toast.warning('10 秒后消失', { duration: 10000 })"
        >
          覆盖 duration
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="
            toast.message('带操作按钮', {
              description: '点击「撤销」可恢复',
              action: { label: '撤销', onClick: () => toast.info('已撤销') },
            })
          "
        >
          带 action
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
              loading: '任务执行中...',
              success: (res: string) => `完成：${res}`,
              error: (err: Error) => `出错：${err.message}`,
            })
          "
        >
          promise（成功）
        </Button>
        <Button
          variant="outline"
          size="sm"
          @click="
            toast.promise(fakePromise(false), {
              loading: '任务执行中...',
              success: '成功',
              error: (err: Error) => `出错：${err.message}`,
            })
          "
        >
          promise（失败）
        </Button>
        <Button variant="outline" size="sm" @click="handleTriggerAll">
          批量触发
        </Button>
        <Button variant="ghost" size="sm" @click="toast.dismiss()">
          关闭所有
        </Button>
      </div>
    </section>
  </PageMain>
</template>
