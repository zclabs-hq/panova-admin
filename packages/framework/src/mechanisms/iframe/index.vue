<script setup lang="ts">
import { PageMain } from '@panova/framework/components/page'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

// 菜单配置了 iframeUrl 时由路由挂载这个页面，在内容区内嵌外部地址
defineOptions({ name: 'IframePage' })

const { t } = useI18n()

const route = useRoute()

/** 缺少地址时回退为空串，交给页面显示空状态 */
const iframeUrl = computed(() => String(route.meta.iframeUrl ?? ''))
</script>

<template>
  <PageMain>
    <!-- 内嵌外部页面：有地址就用 iframe 加载，没地址显示空态 -->
    <div class="min-h-0 flex-1 overflow-hidden rounded-lg border bg-background">
      <iframe
        v-if="iframeUrl"
        :src="iframeUrl"
        :title="t(String(route.meta.title ?? ''))"
        class="size-full border-0"
        referrerpolicy="no-referrer"
        sandbox="allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
      />
      <div v-else class="row-center size-full text-description-muted">
        {{ t('common.empty') }}
      </div>
    </div>
  </PageMain>
</template>
