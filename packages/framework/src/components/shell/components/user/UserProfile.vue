<script setup lang="ts">
import { useAuthStore } from '@panova/framework/stores/auth'
import { Avatar, AvatarFallback, AvatarImage } from '@panova/ui/components/ui/avatar'
import { getAvatarInitial, getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 用户头像与信息展示
defineOptions({ name: 'UserProfile' })

const props = withDefaults(defineProps<{
  /** 隐藏姓名和邮箱，仅显示用户头像；用于顶栏触发器 */
  avatarOnly?: boolean
}>(), { avatarOnly: false })

const { t } = useI18n()

/** 当前用户资料包含头像、姓名、昵称、账号与邮箱 */
const authStore = useAuthStore()

/** 用户展示名，姓名、昵称、账号都为空时使用默认称呼 */
const displayName = computed(() => getUserDisplayName(authStore.userProfile) || t('nav.admin'))

/** 邮箱缺失时保留空文本，避免显示 null */
const displayEmail = computed(() => authStore.userProfile?.email ?? '')

/** 无头像图片时按展示名生成头像文字 */
const avatarFallback = computed(() => getAvatarInitial(displayName.value))
</script>

<template>
  <!-- 用户头像加展示名、邮箱 -->
  <div class="row gap-tight text-left text-sm">
    <Avatar class="size-control rounded-lg">
      <AvatarImage v-if="authStore.userProfile?.avatar?.trim()" :src="authStore.userProfile.avatar" :alt="displayName" />
      <AvatarFallback class="rounded-lg">
        {{ avatarFallback }}
      </AvatarFallback>
    </Avatar>
    <div v-if="!props.avatarOnly" class="grid min-w-0 flex-1 text-left text-sm leading-tight">
      <span class="truncate font-medium" :title="displayName">{{ displayName }}</span>
      <span class="truncate text-caption-muted" :title="displayEmail">{{ displayEmail }}</span>
    </div>
  </div>
</template>
