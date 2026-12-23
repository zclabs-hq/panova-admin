<script setup lang="ts">
import { LoadingBar } from '@panova/framework/components/feedback'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useMultiTabStore } from '@panova/framework/stores/multi-tab'
import { useRouteLoadingStore } from '@panova/framework/stores/route-loading'

// 显示当前路由页面，并缓存需要保留状态的页面实例
defineOptions({ name: 'KeepAliveOutlet' })

/** 身份切换期间暂停渲染页面 */
const authStore = useAuthStore()

/** 提供当前身份允许缓存的页签组件名称 */
const tabStore = useMultiTabStore()

/** 页面切换期间在旧页面上显示加载状态 */
const routeLoadingStore = useRouteLoadingStore()
</script>

<template>
  <!-- 显示最终匹配页面，按路径和刷新计数区分缓存实例；身份切换时卸载旧页面及缓存 -->
  <RouterView v-if="!authStore.isPageOutletSuspended" v-slot="{ Component, route }">
    <!-- 同名页签仍有打开时，关闭单个记录页不会单独清理它的缓存；组件名退出缓存名单时会清理同名缓存 -->
    <KeepAlive :include="tabStore.cachedNames">
      <component
        :is="Component"
        :key="`${route.path}-${tabStore.refreshKeys[route.path] ?? 0}`"
      />
    </KeepAlive>
  </RouterView>
  <!-- 导航尚未完成时保留旧页面：顶边显示进度条，旧页面淡化并挡住点击；两者都延迟出现，快速切换时不闪烁 -->
  <template v-if="routeLoadingStore.pendingRoute">
    <div class="absolute inset-0 z-30 animate-delayed-fade-in bg-background/50" />
    <LoadingBar />
  </template>
</template>
