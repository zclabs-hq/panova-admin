<script setup lang="ts">
import { Check, Languages } from '@lucide/vue'
import { LOCALE_OPTIONS } from '@panova/framework/locales'
import { useAppStore } from '@panova/framework/stores/app'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 语言切换
defineOptions({ name: 'LocaleSwitcher' })

const { t } = useI18n()

/** 当前语言偏好及其更新入口 */
const appStore = useAppStore()

/** 触发按钮上显示的当前语言名，按当前界面语言翻译 */
const currentLabel = computed(() => {
  const option = LOCALE_OPTIONS.find(item => item.value === appStore.locale)

  return option
    ? t(option.labelKey)
    : ''
})
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="sm"
        class="text-xs text-muted-foreground hover:text-foreground has-[>svg]:px-tight"
      >
        <Languages class="size-3.5 shrink-0" aria-hidden="true" />
        <span>{{ currentLabel }}</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem
        v-for="option in LOCALE_OPTIONS"
        :key="option.value"
        @click="appStore.setLocale(option.value)"
      >
        {{ t(option.labelKey) }}
        <Check v-if="appStore.locale === option.value" class="ml-auto size-4" aria-hidden="true" />
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
