<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from '@panova/ui/lib/cn'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div
    data-slot="card-title"
    :class="cn('text-lg leading-none font-semibold', props.class)"
  >
    <slot />
  </div>
</template>
