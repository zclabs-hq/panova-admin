<script setup lang="ts">
// 通用 Logo 图形，供侧栏、登录页和 favicon 复用，本组件负责图形与主题配色，尺寸和动画由使用它的页面控制
defineOptions({ name: 'Logo' })

const props = withDefaults(defineProps<{
  /** badge：圆角主题色底块；duotone：无底双色（默认） */
  variant?: 'badge' | 'duotone'
}>(), {
  variant: 'duotone',
})
</script>

<template>
  <span
    aria-hidden="true"
    class="row-center shrink-0"
    :class="props.variant === 'badge' ? 'rounded-lg bg-primary text-primary-foreground' : 'text-logo-primary'"
  >
    <!-- 路径按 32×32 绘制；无底版裁紧留白，带底版扩为 40×40 并将图形居中 -->
    <svg
      xmlns="http://www.w3.org/2000/svg"
      :viewBox="props.variant === 'badge' ? '0 0 40 40' : '3 3 26 26'"
      fill="currentColor"
      class="size-full"
      focusable="false"
    >
      <g :transform="props.variant === 'badge' ? 'translate(4 4)' : undefined">
        <rect
          x="5" y="4" width="5" height="24" rx="1.5"
          class="text-foreground"
          :class="props.variant === 'badge' ? 'in-[.scheme-vercel]:text-muted-foreground' : undefined"
        />
        <path
          fill-rule="evenodd"
          d="M12 4h9c4 0 6 2 6 6v5c0 4-2 6-6 6H12V4Zm5 5v7h3c1.5 0 2-1 2-2.5v-2C22 9.8 21 9 20 9h-3Z"
        />
      </g>
    </svg>
  </span>
</template>
