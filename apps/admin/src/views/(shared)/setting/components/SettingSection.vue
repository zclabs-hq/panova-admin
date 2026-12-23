<script setup lang="ts">
// 设置面板里的一节：可选的小标题和说明在上，字段紧随其后，节与节之间的分割线由外层容器的 divide-y 绘制，首节不留上边距、末节不留下边距，分割线上下留白一致
defineOptions({ name: 'SettingSection' })

const props = defineProps<{
  /** 分节标题；首节放总开关等不需要标题的字段时不传 */
  title?: string
  /** 标题下方的说明 */
  description?: string
}>()

/** 分节内容 */
defineSlots<{
  /** 分节内的字段 */
  default?: () => unknown
  /** 标题行右侧的操作 */
  actions?: () => unknown
}>()
</script>

<template>
  <section class="col gap-tight py-base first:pt-0 last:pb-0">
    <div v-if="props.title" class="flex items-start justify-between gap-base">
      <div class="col min-w-0 gap-0.5">
        <h3 class="text-title">
          {{ props.title }}
        </h3>
        <p v-if="props.description" class="text-caption-muted leading-relaxed">
          {{ props.description }}
        </p>
      </div>
      <div v-if="$slots.actions" class="row shrink-0 gap-tight">
        <slot name="actions" />
      </div>
    </div>
    <slot />
  </section>
</template>
