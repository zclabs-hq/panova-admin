<script setup lang="ts">
import { X } from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** 按钮权限码输入组件的值和禁用状态 */
interface Props {
  /** 当前按钮的权限码列表 */
  modelValue: string[]
  /** 禁止增删权限码 */
  disabled?: boolean
}

/** 权限码变化由父表单保存 */
interface Emits {
  /** 更新后的完整权限码列表 */
  (e: 'update:modelValue', value: string[]): void
}

// 逐条输入并管理菜单按钮权限码
defineOptions({ name: 'MenuButtonPermissionInput', inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

const emit = defineEmits<Emits>()

const { t } = useI18n()

/** 尚未追加的权限码输入 */
const input = ref('')

/** 非空且未重复时才允许追加 */
const canAdd = computed(() => {
  const code = input.value.trim()

  return code.length > 0 && !props.modelValue.includes(code)
})

/** 校验并追加一条按钮权限标识 */
function handleAdd() {
  const code = input.value.trim()

  if (!code || props.modelValue.includes(code)) {
    input.value = ''
    return
  }
  emit('update:modelValue', [...props.modelValue, code])
  input.value = ''
}

/**
 * 移除指定位置的按钮权限标识
 * @param index 要移除的权限码位置
 */
function handleRemove(index: number) {
  emit('update:modelValue', props.modelValue.filter((_, i) => i !== index))
}

/**
 * 在权限输入框按 Enter 时提交当前权限标识
 * @param event 权限码输入框的键盘事件
 */
function handleInputKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    handleAdd()
  }
}
</script>

<template>
  <!-- 菜单按钮权限码输入：一行一个权限码，按 Enter 或点击新增追加 -->
  <div class="col gap-tight">
    <ul
      v-if="modelValue.length > 0"
      class="divide-y overflow-hidden rounded-md border border-input bg-background"
    >
      <li
        v-for="(tag, index) in modelValue"
        :key="`${tag}-${index}`"
        class="row gap-tight p-tight"
      >
        <span
          class="row-center size-5 shrink-0 rounded bg-muted text-label-muted"
          aria-hidden="true"
        >
          {{ index + 1 }}
        </span>
        <code class="min-w-0 flex-1 truncate font-mono text-sm leading-tight">{{ tag }}</code>
        <ActionIconButton
          variant="destructive"
          :label="t('page.system.menu.removePermission', { permission: tag })"
          :disabled="disabled"
          @click="handleRemove(index)"
        >
          <X aria-hidden="true" />
        </ActionIconButton>
      </li>
    </ul>

    <div
      v-else
      class="state-dashed-muted text-center"
    >
      {{ t('page.system.menu.permissionEmpty') }}
    </div>

    <!-- 输入框和新增按钮：重复的权限码不会再次添加 -->
    <div class="row gap-tight">
      <TextInput
        v-bind="$attrs"
        v-model="input"
        :disabled="disabled"
        :clearable="false"
        class="min-w-0 flex-1"
        input-class="font-mono text-sm"
        :placeholder="t('page.system.menu.permissionPlaceholder')"
        @keydown="handleInputKeydown"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="shrink-0"
        :disabled="disabled || !canAdd"
        @click="handleAdd"
      >
        {{ t('page.system.menu.addPermission') }}
      </Button>
    </div>
  </div>
</template>
