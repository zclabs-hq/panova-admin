<script setup lang="ts">
import { Check } from '@lucide/vue'
import { useThemeMode } from '@panova/framework/composables/useTheme'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { useI18n } from 'vue-i18n'

// 登录页主题切换按钮：浅色 / 深色 / 跟随系统
defineOptions({ name: 'ThemeToggle' })

const { t } = useI18n()

/** 主题模式、候选项、当前图标及设置入口 */
const { themeMode, themeItems, currentThemeIcon, setThemeMode } = useThemeMode()
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <ActionIconButton :label="t('theme.toggle')" :tight="false">
        <component :is="currentThemeIcon" aria-hidden="true" />
      </ActionIconButton>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" side="bottom">
      <DropdownMenuItem
        v-for="item in themeItems"
        :key="item.value"
        @click="setThemeMode(item.value)"
      >
        <component :is="item.icon" class="size-4" aria-hidden="true" />
        {{ item.label }}
        <Check v-if="themeMode === item.value" class="ml-auto size-4" aria-hidden="true" />
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
