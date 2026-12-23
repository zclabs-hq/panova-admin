<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'
import { Avatar, AvatarFallback } from '@panova/ui/components/ui/avatar'
import { getAvatarInitial } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 切换租户、进入或退出代入、其他标签页替换身份时的整页遮罩，旧身份的菜单和数据清空后，新工作区还要一会儿才能渲染出来，用它盖住这段空白，也挡住旧页面在新令牌下的操作
defineOptions({ name: 'IdentitySwitchOverlay' })

const { t } = useI18n()

/** 读取身份切换状态 */
const authStore = useAuthStore()

/** 两侧头像的名称，起点和终点都有时才展示交接动画 */
const ends = computed(() => {
  const target = authStore.identitySwitchTarget

  return target?.from && target.to
    ? {
        from: getAvatarInitial(target.from),
        to: getAvatarInitial(target.to),
      }
    : null
})

/** 遮罩说明，调用方没有传入时使用通用文案 */
const message = computed(() => authStore.identitySwitchTarget?.message ?? t('shell.identitySwitch.switching'))
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-150 ease-out"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-200 ease-in"
    leave-to-class="opacity-0"
  >
    <!-- 层级要比弹窗（z-50）高，才能连同还开着的确认弹窗一起盖住 -->
    <div
      v-if="authStore.isSwitchingIdentity"
      role="status"
      aria-live="polite"
      class="fixed inset-0 z-[60] row-center bg-background/80 backdrop-blur-sm"
    >
      <!-- 背景层立即挡住操作，卡片延迟淡入，切换很快完成时不会闪一下 -->
      <div class="col min-w-72 animate-delayed-fade-in items-center gap-loose rounded-xl border bg-background px-shell py-loose">
        <div v-if="ends" class="row gap-base">
          <Avatar class="size-12">
            <AvatarFallback class="text-lg text-muted-foreground">
              {{ ends.from }}
            </AvatarFallback>
          </Avatar>
          <!-- 圆点沿细线从起点移到终点，表示身份正在交接 -->
          <div aria-hidden="true" class="relative h-px w-16 bg-border">
            <span class="absolute top-1/2 left-0 size-1.5 -translate-1/2 rounded-full bg-primary motion-safe:animate-identity-transfer" />
          </div>
          <Avatar class="size-12 ring-4 ring-primary/10">
            <AvatarFallback class="bg-primary/10 text-lg font-medium text-primary">
              {{ ends.to }}
            </AvatarFallback>
          </Avatar>
        </div>
        <LoaderCircle v-else aria-hidden="true" class="size-6 text-muted-foreground motion-safe:animate-spin" />
        <span class="max-w-80 text-center text-sm text-foreground">{{ message }}</span>
      </div>
    </div>
  </Transition>
</template>
