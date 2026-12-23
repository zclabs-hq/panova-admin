<script setup lang="ts">
import { useI18n } from 'vue-i18n'

// 页签上的计数角标：为 0 时不显示，超过 99 显示 99+；我的消息和顶栏通知的页签共用
defineOptions({ name: 'MessageUnreadCount' })

const props = defineProps<Props>()

interface Props {
  /** 未读数 */
  count: number
  /** 读屏名称，默认读作未读条数；待办等其他计数传入自己的说法 */
  label?: string
}

const { t } = useI18n()
</script>

<template>
  <span
    v-if="props.count > 0"
    class="rounded-full bg-primary px-1.5 text-xs leading-4 text-primary-foreground"
    :aria-label="props.label ?? t('notification.unreadBadge', { count: props.count })"
  >
    {{ props.count > 99 ? '99+' : props.count }}
  </span>
</template>
