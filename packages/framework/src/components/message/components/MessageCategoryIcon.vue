<script setup lang="ts">
import type { Component } from 'vue'
import { Bell, Briefcase, Megaphone, ShieldExclamationPoint, Sparkles } from '@lucide/vue'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CATEGORY } from '@panova/framework/enums'
import { cn } from '@panova/ui/lib/cn'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 消息分类图标，我的消息和顶栏通知共用；按分类区分图标和颜色，未分类按系统通知显示，公告统一用喇叭
defineOptions({ name: 'MessageCategoryIcon' })

const props = withDefaults(defineProps<Props>(), { size: 'md' })

interface Props {
  /** 消息分类 */
  category?: MESSAGE_CATEGORY
  /** 是否为公告，公告不分类 */
  announcement?: boolean
  /** md 用于列表行，lg 用于详情头部 */
  size?: 'md' | 'lg'
}

const { t } = useI18n()

/** 消息分类字典 */
const categoryDict = useDict(DICT_TYPE.MESSAGE_CATEGORY)

/** 各分类的图标颜色 */
const CATEGORY_CLASS: Record<MESSAGE_CATEGORY, string> = {
  [MESSAGE_CATEGORY.BUSINESS]: 'text-primary',
  [MESSAGE_CATEGORY.SYSTEM]: 'text-muted-foreground',
  [MESSAGE_CATEGORY.SECURITY]: 'text-warning',
  [MESSAGE_CATEGORY.MARKETING]: 'text-success',
}

/** 各分类的图标 */
const CATEGORY_ICON: Record<MESSAGE_CATEGORY, Component> = {
  [MESSAGE_CATEGORY.BUSINESS]: Briefcase,
  [MESSAGE_CATEGORY.SYSTEM]: Bell,
  [MESSAGE_CATEGORY.SECURITY]: ShieldExclamationPoint,
  [MESSAGE_CATEGORY.MARKETING]: Sparkles,
}

/** 实际显示的分类 */
const displayCategory = computed(() => props.category ?? MESSAGE_CATEGORY.SYSTEM)

/** 分类名称，供读屏和悬停提示 */
const label = computed(() => props.announcement
  ? t('notification.tabAnnouncement')
  : categoryDict.label(displayCategory.value))
</script>

<template>
  <!-- 无底色的图标，由调用方的行布局负责垂直居中 -->
  <component
    :is="props.announcement ? Megaphone : CATEGORY_ICON[displayCategory]"
    :class="cn(
      'shrink-0',
      props.size === 'lg' ? 'size-5' : 'size-4',
      props.announcement ? 'text-primary' : CATEGORY_CLASS[displayCategory],
    )"
    role="img"
    :aria-label="label"
  />
</template>
