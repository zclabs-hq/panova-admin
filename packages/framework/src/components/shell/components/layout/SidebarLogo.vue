<script setup lang="ts">
import { Logo } from '@panova/framework/components/logo'
import { useAuthStore } from '@panova/framework/stores/auth'
import { useSystemSettingStore } from '@panova/framework/stores/system-setting'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

// 侧栏入口：组合 Logo、系统名称和首页链接，折叠时只保留图形
defineOptions({ name: 'SidebarLogo' })

const props = defineProps<{
  /** 是否隐藏应用名称 */
  collapsed?: boolean
}>()

/** 点击后回到当前身份的首页 */
const authStore = useAuthStore()

/** 展开时显示系统外观设置里的系统名称 */
const systemSettingStore = useSystemSettingStore()

/** 当前身份的首页，平台后台和租户工作区各不相同 */
const homePath = computed(() => authStore.activeNamespace?.defaultPath ?? '/')

/** 系统外观设置里的系统名称 */
const systemTitle = computed(() => systemSettingStore.systemAppearance.systemTitle)

/** 内置品牌展示完整产品名；其他系统或租户的自定义名称保持原样 */
const isPanovaTitle = computed(() => {
  const label = systemTitle.value.trim()

  return label === 'Panova' || label === 'Panova Admin'
})

/** 内置品牌使用完整名称，自定义系统名称保持原样 */
const displayLabel = computed(() => isPanovaTitle.value ? 'Panova Admin' : systemTitle.value)
</script>

<template>
  <!-- 折叠时只留图标，链接仍以应用名称提供无障碍标签；图形始终靠左，居中与否由容器的内边距决定，折叠动画里不会左右跳 -->
  <RouterLink :to="homePath" :aria-label="displayLabel" class="row gap-tight overflow-hidden">
    <Logo variant="duotone" class="size-6" />
    <Transition
      enter-active-class="transition-all duration-300"
      enter-from-class="w-0 opacity-0"
      enter-to-class="w-auto opacity-100"
      leave-active-class="transition-all duration-300"
      leave-from-class="w-auto opacity-100"
      leave-to-class="w-0 opacity-0"
    >
      <span v-if="!props.collapsed" class="ml-0.5 truncate text-base font-medium text-foreground">
        <template v-if="isPanovaTitle">
          Panova <span class="font-normal">Admin</span>
        </template>
        <template v-else>
          {{ displayLabel }}
        </template>
      </span>
    </Transition>
  </RouterLink>
</template>
