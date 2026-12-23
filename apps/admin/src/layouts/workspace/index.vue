<script setup lang="ts">
import { ErrorBoundary } from '@panova/framework/components/feedback'
import { ShellLayout } from '@panova/framework/components/shell'
import { KeepAliveOutlet } from '@panova/framework/router'

// 租户工作台整体布局：外壳由 ShellLayout 组合，这里只放内容出口
defineOptions({ name: 'WorkspaceLayout' })
</script>

<template>
  <ShellLayout>
    <!-- 内容区：错误边界负责显示异常状态，避免整页白屏 -->
    <ErrorBoundary>
      <KeepAliveOutlet />
    </ErrorBoundary>
  </ShellLayout>
</template>
