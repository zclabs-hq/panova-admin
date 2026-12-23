<script setup lang="ts">
import { RotateCw, TriangleExclamationPoint } from '@lucide/vue'
import { isRequestError } from '@panova/framework/service/request-error'
import { Button } from '@panova/ui/components/ui/button'
import { onErrorCaptured, ref } from 'vue'
import { useI18n } from 'vue-i18n'

// 错误边界：子组件渲染失败时展示失败说明、重试和刷新页面
defineOptions({ name: 'ErrorBoundary' })

const { t } = useI18n()

/** 最近一次子组件渲染错误；清空后恢复插槽渲染 */
const error = ref<Nullable<Error>>(null)

/** 原始错误信息和控制台堆栈只在开发环境输出，线上用户看不懂也不该看到代码细节 */
const isDev = import.meta.env.DEV

onErrorCaptured<unknown>((err) => {
  // 接口请求异常不属于组件渲染崩溃，放行给上层 app.config.errorHandler 统一处理
  if (isRequestError(err)) {
    return true
  }
  error.value = err instanceof Error
    ? err
    : new Error(String(err))
  // 错误在这里被拦下，不再向上冒泡，开发时在控制台留下堆栈
  if (isDev)
    console.error(err)
  return false
})

/** 用户点击重试时重置错误边界并重新渲染插槽内容 */
function handleRetry() {
  error.value = null
}

/** 重试仍失败时整页刷新，重新加载可能已更新的页面资源 */
function handleReload() {
  window.location.reload()
}
</script>

<template>
  <slot v-if="!error" />
  <div v-else role="alert" class="col min-h-80 flex-1 items-center justify-center gap-loose p-loose text-center">
    <div class="row-center size-12 rounded-full bg-destructive-subtle text-destructive">
      <TriangleExclamationPoint class="size-6" aria-hidden="true" />
    </div>

    <div class="col items-center gap-tight">
      <h2 class="text-title">
        {{ t('common.componentError') }}
      </h2>
      <p class="text-description-muted">
        {{ t('common.componentErrorHint') }}
      </p>
    </div>

    <code
      v-if="isDev && error.message"
      class="max-w-md rounded-md bg-muted p-tight font-mono text-caption-muted break-all"
    >{{ error.message }}</code>

    <div class="row gap-tight">
      <Button size="sm" @click="handleRetry">
        <RotateCw class="size-3.5" aria-hidden="true" />
        {{ t('common.retry') }}
      </Button>
      <Button variant="outline" size="sm" @click="handleReload">
        {{ t('common.refreshPage') }}
      </Button>
    </div>
  </div>
</template>
