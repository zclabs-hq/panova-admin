<script setup lang="ts">
// 个人中心卡片里的一节：上方两行放标题和概要说明，操作靠右，内容紧随其后；外框、左右内边距和节间分割线由页面上的大卡片统一绘制
defineOptions({ name: 'ProfileSectionCard' })

const props = defineProps<Props>()

interface Props {
  /** 当前分节标题 */
  title: string
  /** 标题下方的可选概要说明 */
  description?: string
}
</script>

<template>
  <section class="min-w-0 pb-base">
    <header class="flex flex-wrap items-start justify-between gap-x-base gap-y-tight pt-base pb-tight">
      <div class="col min-w-0 gap-1">
        <h2 class="text-title leading-tight">
          {{ props.title }}
        </h2>
        <p v-if="props.description" class="max-w-2xl text-caption-muted text-pretty">
          {{ props.description }}
        </p>
      </div>
      <div v-if="$slots.actions" class="row shrink-0 gap-tight">
        <slot name="actions" />
      </div>
    </header>

    <div class="min-w-0">
      <slot />
    </div>
  </section>
</template>
