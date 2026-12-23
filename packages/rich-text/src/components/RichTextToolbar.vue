<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import type { Component } from 'vue'
import {
  ChevronDown,
  ImagePlus,
  Italic,
  LetterB,
  Link,
  List,
  ListIndentIncrease,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Table,
  Underline,
  Undo2,
  Unlink,
} from '@lucide/vue'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@panova/ui/components/ui/dropdown-menu'
import { Label } from '@panova/ui/components/ui/label'
import { Popover, PopoverAnchor, PopoverContent } from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { unrefElement } from '@vueuse/core'
import { computed, ref, useId, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

// 富文本工具栏：段落样式（正文、二级标题、三级标题）、首行缩进、列表、链接、图片和基础表格，只显示编辑器已注册扩展的按钮，消息中心的后端白名单与这些格式一致
defineOptions({ name: 'RichTextToolbar' })

const props = defineProps<Props>()

interface Props {
  /** Tiptap 编辑器，工具栏按它注册的扩展决定显示哪些按钮 */
  editor: Editor
}

/** 工具栏按钮 */
interface ToolbarAction {
  key: string
  /** 按钮依赖的扩展名，编辑器没有注册时不显示 */
  extension: string
  label: string
  icon: Component
  /** 当前选区是否已应用该格式 */
  active?: () => boolean
  run: () => void
}

/** 链接允许的协议，与输入框下方的提示一致 */
const LINK_PROTOCOL = /^(?:https?:\/\/|mailto:)/i

/** 图片地址允许的协议 */
const IMAGE_PROTOCOL = /^https?:\/\//i

const { t } = useI18n()

/** 段落菜单和悬停提示都用同一个按钮定位 */
const blockStyleButton = useTemplateRef<InstanceType<typeof Button>>('blockStyleButton')

/** 地址输入弹层 */
const { state: urlOpen, setValue: setUrlOpen, setTrue: openUrlPopover, setFalse: closeUrlPopover } = useBoolean()

/** 地址输入的用途 */
const urlTarget = ref<'link' | 'image'>('link')

/** 输入中的地址 */
const url = ref('')

/** 地址输入框的 id，同页多个编辑器时互不冲突 */
const urlInputId = useId()

/**
 * 在当前选区上链式执行命令
 *
 * @returns 已聚焦的命令链
 */
function chain() {
  return props.editor.chain().focus()
}

/** 编辑器已注册的扩展名，StarterKit 等组合扩展已展开成各自的子扩展 */
const registeredExtensions = computed(() => new Set(props.editor.extensionManager.extensions.map(extension => extension.name)))

/** 文字格式按钮 */
const formatActions = computed<ToolbarAction[]>(() => [
  {
    key: 'bold',
    extension: 'bold',
    label: t('richText.toolbar.bold'),
    icon: LetterB,
    active: () => props.editor.isActive('bold'),
    run: () => chain().toggleBold().run(),
  },
  {
    key: 'italic',
    extension: 'italic',
    label: t('richText.toolbar.italic'),
    icon: Italic,
    active: () => props.editor.isActive('italic'),
    run: () => chain().toggleItalic().run(),
  },
  {
    key: 'underline',
    extension: 'underline',
    label: t('richText.toolbar.underline'),
    icon: Underline,
    active: () => props.editor.isActive('underline'),
    run: () => chain().toggleUnderline().run(),
  },
  {
    key: 'strike',
    extension: 'strike',
    label: t('richText.toolbar.strike'),
    icon: Strikethrough,
    active: () => props.editor.isActive('strike'),
    run: () => chain().toggleStrike().run(),
  },
])

/** 段落样式，只有注册了标题扩展时显示 */
type BlockStyle = 'paragraph' | 'h2' | 'h3'

/** 段落样式选项 */
const blockStyles = computed<{ value: BlockStyle, label: string }[]>(() => [
  {
    value: 'paragraph',
    label: t('richText.toolbar.paragraph'),
  },
  {
    value: 'h2',
    label: t('richText.toolbar.heading2'),
  },
  {
    value: 'h3',
    label: t('richText.toolbar.heading3'),
  },
])

/**
 * 读取光标所在块的样式；列表、引用里的文字也算正文
 *
 * @returns 当前段落样式
 */
function currentBlockStyle(): BlockStyle {
  if (props.editor.isActive('heading', { level: 2 })) {
    return 'h2'
  }
  return props.editor.isActive('heading', { level: 3 })
    ? 'h3'
    : 'paragraph'
}

/**
 * 把光标所在的块设为指定样式
 *
 * @param value 段落样式
 */
function applyBlockStyle(value: unknown) {
  if (value === 'h2' || value === 'h3') {
    chain().setHeading({
      level: value === 'h2'
        ? 2
        : 3,
    }).run()
    return
  }
  chain().setParagraph().run()
}

/** 段落结构按钮 */
const blockActions = computed<ToolbarAction[]>(() => [
  {
    key: 'indent',
    extension: 'firstLineIndent',
    label: t('richText.toolbar.firstLineIndent'),
    icon: ListIndentIncrease,
    active: () => props.editor.isActive('paragraph', { indent: true }),
    run: () => chain().toggleFirstLineIndent().run(),
  },
  {
    key: 'bullet',
    extension: 'bulletList',
    label: t('richText.toolbar.bulletList'),
    icon: List,
    active: () => props.editor.isActive('bulletList'),
    run: () => chain().toggleBulletList().run(),
  },
  {
    key: 'ordered',
    extension: 'orderedList',
    label: t('richText.toolbar.orderedList'),
    icon: ListOrdered,
    active: () => props.editor.isActive('orderedList'),
    run: () => chain().toggleOrderedList().run(),
  },
  {
    key: 'quote',
    extension: 'blockquote',
    label: t('richText.toolbar.blockquote'),
    icon: Quote,
    active: () => props.editor.isActive('blockquote'),
    run: () => chain().toggleBlockquote().run(),
  },
])

/** 插入类按钮 */
const insertActions = computed<ToolbarAction[]>(() => [
  {
    key: 'link',
    extension: 'link',
    label: t('richText.toolbar.link'),
    icon: Link,
    active: () => props.editor.isActive('link'),
    run: () => openUrlDialog('link'),
  },
  {
    key: 'unlink',
    extension: 'link',
    label: t('richText.toolbar.unlink'),
    icon: Unlink,
    run: () => chain().extendMarkRange('link').unsetLink().run(),
  },
  {
    key: 'image',
    extension: 'image',
    label: t('richText.toolbar.image'),
    icon: ImagePlus,
    run: () => openUrlDialog('image'),
  },
  {
    key: 'table',
    extension: 'table',
    label: t('richText.toolbar.table'),
    icon: Table,
    run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
])

/** 撤销和重做 */
const historyActions = computed<ToolbarAction[]>(() => [
  {
    key: 'undo',
    extension: 'undoRedo',
    label: t('richText.toolbar.undo'),
    icon: Undo2,
    run: () => chain().undo().run(),
  },
  {
    key: 'redo',
    extension: 'undoRedo',
    label: t('richText.toolbar.redo'),
    icon: Redo2,
    run: () => chain().redo().run(),
  },
])

/** 按钮分组，组间加分隔线；去掉编辑器没有注册扩展的按钮 */
const groups = computed(() => [
  formatActions.value,
  blockActions.value,
  insertActions.value,
  historyActions.value,
]
  .map(group => group.filter(action => registeredExtensions.value.has(action.extension)))
  .filter(group => group.length > 0))

/**
 * 打开地址输入，编辑链接时带出原地址
 *
 * @param target 链接或图片
 */
function openUrlDialog(target: 'link' | 'image') {
  urlTarget.value = target
  url.value = target === 'link'
    ? String(props.editor.getAttributes('link').href ?? '')
    : ''
  openUrlPopover()
}

/** 应用地址：链接为空时去掉链接，图片为空时不插入；链接只接受 http、https 和 mailto，图片只接受 http 和 https */
function applyUrl() {
  // 1. 读取去除首尾空白后的地址并关闭输入气泡
  const value = url.value.trim()

  closeUrlPopover()

  // 2. 链接模式下按地址清空或写入合法协议链接，图片模式下插入合法协议图片
  if (urlTarget.value === 'link') {
    if (value === '') {
      chain().extendMarkRange('link').unsetLink().run()
      return
    }
    if (LINK_PROTOCOL.test(value)) {
      chain().extendMarkRange('link').setLink({ href: value }).run()
    }
    return
  }
  if (IMAGE_PROTOCOL.test(value)) {
    chain().setImage({ src: value }).run()
  }
}
</script>

<template>
  <Popover :open="urlOpen" @update:open="setUrlOpen">
    <PopoverAnchor as-child>
      <div class="row flex-wrap gap-1 border-b px-1 py-0.5" role="toolbar" :aria-label="t('richText.toolbar.label')">
        <!-- 段落样式：正文与标题互相切换 -->
        <template v-if="registeredExtensions.has('heading')">
          <DropdownMenu :modal="false">
            <Tooltip>
              <TooltipTrigger as-child>
                <DropdownMenuTrigger as-child>
                  <Button
                    ref="blockStyleButton"
                    type="button"
                    variant="ghost"
                    size="sm"
                    class="h-control-tight w-24 justify-between px-tight font-normal"
                    :aria-label="t('richText.toolbar.blockStyle')"
                    @mousedown.prevent
                  >
                    {{ blockStyles.find(style => style.value === currentBlockStyle())?.label }}
                    <ChevronDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>{{ t('richText.toolbar.blockStyle') }}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent
              :reference="unrefElement(blockStyleButton) ?? undefined"
              align="start"
              class="min-w-32"
              @close-auto-focus.prevent="props.editor.commands.focus()"
            >
              <DropdownMenuRadioGroup :model-value="currentBlockStyle()" @update:model-value="applyBlockStyle">
                <DropdownMenuRadioItem v-for="style in blockStyles" :key="style.value" :value="style.value">
                  <span :class="cn(style.value === 'h2' && 'text-base font-semibold', style.value === 'h3' && 'font-semibold')">{{ style.label }}</span>
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Separator orientation="vertical" class="h-4!" />
        </template>
        <template v-for="(group, index) in groups" :key="index">
          <Separator v-if="index > 0" orientation="vertical" class="h-4!" />
          <Tooltip v-for="action in group" :key="action.key">
            <TooltipTrigger as-child>
              <ActionIconButton
                :label="action.label"
                :tooltip="false"
                :aria-pressed="action.active ? action.active() : undefined"
                @mousedown.prevent
                @click="action.run()"
              >
                <component :is="action.icon" aria-hidden="true" />
              </ActionIconButton>
            </TooltipTrigger>
            <TooltipContent>{{ action.label }}</TooltipContent>
          </Tooltip>
        </template>
      </div>
    </PopoverAnchor>
    <PopoverContent align="start" class="w-80">
      <form class="col gap-tight" @submit.prevent="applyUrl">
        <Label class="leading-normal font-semibold" :for="urlInputId">
          {{ urlTarget === 'link' ? t('richText.toolbar.linkUrl') : t('richText.toolbar.imageUrl') }}
        </Label>
        <TextInput
          :id="urlInputId"
          v-model="url"
          placeholder="https://"
          autofocus
        />
        <p class="text-caption-muted">
          {{ urlTarget === 'link' ? t('richText.toolbar.linkHint') : t('richText.toolbar.imageHint') }}
        </p>
        <div class="row justify-end gap-tight">
          <Button type="button" variant="ghost" size="sm" @click="closeUrlPopover">
            {{ t('common.cancel') }}
          </Button>
          <Button type="submit" size="sm">
            {{ t('common.confirm') }}
          </Button>
        </div>
      </form>
    </PopoverContent>
  </Popover>
</template>
