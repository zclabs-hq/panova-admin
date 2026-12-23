<script setup lang="ts">
import type { FileFormat } from '@panova/framework/enums'
import type { FileTemplateExportRecord, FileTemplateExportSubmit } from '../types'
import { Download, FileDown, SlidersHorizontal } from '@lucide/vue'
import { EXPORT_OUTPUT_MODE, FILE_TEMPLATE_TYPE } from '@panova/framework/enums'
import { DEFAULT_LOCALE } from '@panova/framework/locales'
import { useAppStore } from '@panova/framework/stores/app'
import { useAuthStore } from '@panova/framework/stores/auth'
import { ActionIconButton } from '@panova/ui/components/ui-ext/action-icon-button'
import { PlainButton } from '@panova/ui/components/ui-ext/plain-button'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Popover, PopoverContent, PopoverTrigger } from '@panova/ui/components/ui/popover'
import { Separator } from '@panova/ui/components/ui/separator'
import { Skeleton } from '@panova/ui/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@panova/ui/components/ui/tooltip'
import { cn } from '@panova/ui/lib/cn'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { readPreferredExportFormat, savePreferredExportFormat, useExportTask } from '../composables/useExportTask'
import {
  buildExportLocaleOptions,
  collectTemplateLocales,
  findTemplateVariant,
  pickDefaultExportLocale,
  sortExportFormats,
  useExportTemplates,
} from '../composables/useExportTemplates'

// 快速导出单据，所有模板都只有一种格式时显示列表，否则按模板和格式显示网格
defineOptions({ name: 'FileTemplateQuickExport' })

const props = withDefaults(defineProps<{
  /** 业务模块，例如 sales */
  businessModule: string
  /** 模块内的业务类型，例如 order */
  businessType: string
  /** 当前勾选的单据记录 */
  records: readonly FileTemplateExportRecord[]
  /** 外部禁用开关 */
  disabled?: boolean
  /** 禁用时的悬停提示文案 */
  disabledReason?: string
  /** 提交单据导出任务的接口 */
  submit: FileTemplateExportSubmit
}>(), {
  disabled: false,
  disabledReason: '',
})

const emit = defineEmits<{
  /** 从「更多选项…」打开导出单据弹框，沿用当前导出语言 */
  more: [payload: { locale: string }]
}>()

/** 导出网格中可点击单元格的坐标 */
interface GridCoordinate {
  row: number
  col: number
}

/** 当前导出语言下的模板行 */
interface QuickExportRow {
  code: string
  name: string
  formats: FileFormat[]
  preferredFormat: Nullable<FileFormat>
}

const { t } = useI18n()

/** 应用状态与界面语言 */
const appStore = useAppStore()

/** 当前身份与用户资料 */
const authStore = useAuthStore()

/** 弹层开关 */
const { state: popoverOpen, setValue: setPopoverOpen, setFalse: closePopover } = useBoolean()

/** 打开弹层时保存勾选结果，后续更改不影响本次导出 */
const fixedRecords = shallowRef<readonly FileTemplateExportRecord[]>([])

/** 当前选择的导出语言 */
const exportLocale = shallowRef<string>(DEFAULT_LOCALE)

/** 鼠标悬停或键盘聚焦的格式，用于高亮对应列头 */
const activeFormat = shallowRef<Nullable<FileFormat>>(null)

/** 按 Tab 进入网格时获得焦点的单元格，网格内用方向键移动 */
const tabbableCoord = ref<GridCoordinate>({ row: 0, col: 0 })

/** 单元格按钮的 DOM 引用，供方向键切换焦点 */
const cellButtons = new Map<string, HTMLElement>()

/** 当前业务的单据模板列表 */
const templates = useExportTemplates(
  () => ({ businessModule: props.businessModule, businessType: props.businessType }),
  FILE_TEMPLATE_TYPE.DOCUMENT,
)

/** 提交导出任务并校验单次导出上限 */
const exportTask = useExportTask(closePopover)

/** 未勾选单据或调用方禁用导出时，不打开弹层 */
const isDisabled = computed(() => props.disabled || props.records.length === 0)

/** 工具栏图标的无障碍名称与悬停提示 */
const triggerLabel = computed(() => {
  if (props.disabled && props.disabledReason) {
    return props.disabledReason
  }
  if (props.records.length === 0) {
    return props.disabledReason.length > 0
      ? props.disabledReason
      : t('export.selectRecordsHint')
  }
  return t('export.documentAction')
})

/** 所有可用模板支持的导出语言 */
const availableLocales = computed(() => collectTemplateLocales(templates.options.value))

/** 弹层头部语言切换选项（仅多语言时展示） */
const localeOptions = computed(() => buildExportLocaleOptions(availableLocales.value, t, true))

/** 当前所选导出语言下可用的单据模板行 */
const visibleRows = computed<QuickExportRow[]>(() => {
  const userId = authStore.userProfile?.id

  return templates.options.value.flatMap((template) => {
    const variant = findTemplateVariant(template, exportLocale.value)

    if (!variant) {
      return []
    }

    const formats = sortExportFormats(variant.formats.map(format => format.fileFormat))

    const preferred = readPreferredExportFormat(props.businessModule, props.businessType, template.code, userId)

    return [
      {
        code: template.code,
        name: variant.name,
        formats,
        preferredFormat: preferred && formats.includes(preferred)
          ? preferred
          : null,
      },
    ]
  })
})

/** 所有模板都只有一种格式时省略列头，在每行末尾显示格式 */
const allSingleFormat = computed(() =>
  visibleRows.value.length > 0 && visibleRows.value.every(row => row.formats.length === 1),
)

/** 网格列头按导出格式去重排序 */
const matrixFormats = computed(() =>
  sortExportFormats(visibleRows.value.flatMap(row => row.formats)),
)

/** 模板名称列占用剩余空间，每个格式列使用固定宽度 */
const matrixGridStyle = computed(() => ({
  gridTemplateColumns: `minmax(6rem, 1fr) repeat(${matrixFormats.value.length}, 2.75rem)`,
}))

/**
 * 保存或移除单元格的 DOM 引用
 *
 * @param rowIndex 行下标
 * @param colIndex 列下标
 * @param element 组件实例或 DOM 元素
 */
function setCellRef(rowIndex: number, colIndex: number, element: unknown) {
  const key = `${rowIndex}:${colIndex}`

  const target = element instanceof HTMLElement
    ? element
    : typeof element === 'object' && element != null && '$el' in element && element.$el instanceof HTMLElement
      ? element.$el
      : null

  if (target) {
    cellButtons.set(key, target)
  }
  else {
    cellButtons.delete(key)
  }
}

/**
 * 单格式列表只有首列可用，网格中只有模板支持的格式可以选择
 *
 * @param rowIndex 行下标
 * @param colIndex 列下标
 * @returns 可点击与聚焦时返回 true
 */
function isCellEnabled(rowIndex: number, colIndex: number): boolean {
  const row = visibleRows.value[rowIndex]

  if (!row) {
    return false
  }
  if (allSingleFormat.value) {
    return colIndex === 0 && row.formats.length > 0
  }

  const format = matrixFormats.value[colIndex]

  return format != null && row.formats.includes(format)
}

/**
 * 首次聚焦时优先选择第一行的常用格式，其次选择该行首个可用格式
 *
 * @returns 默认焦点坐标
 */
function firstFocusableCoord(): GridCoordinate {
  const firstRow = visibleRows.value[0]

  if (!firstRow) {
    return { row: 0, col: 0 }
  }
  if (allSingleFormat.value) {
    return { row: 0, col: 0 }
  }
  if (firstRow.preferredFormat) {
    const preferredCol = matrixFormats.value.indexOf(firstRow.preferredFormat)

    if (preferredCol !== -1) {
      return { row: 0, col: preferredCol }
    }
  }

  const firstCol = matrixFormats.value.findIndex(format => firstRow.formats.includes(format))

  return {
    row: 0,
    col: Math.max(0, firstCol),
  }
}

/**
 * 判断按 Tab 进入网格时焦点是否落在该单元格
 *
 * @param rowIndex 行下标
 * @param colIndex 列下标
 * @returns 与当前 roving tabindex 坐标一致时返回 true
 */
function isTabbableCell(rowIndex: number, colIndex: number): boolean {
  return tabbableCoord.value.row === rowIndex && tabbableCoord.value.col === colIndex
}

/**
 * 移动焦点，同步更新列头高亮和下次按 Tab 进入网格的位置
 *
 * @param rowIndex 目标行下标
 * @param colIndex 目标列下标
 */
function focusCell(rowIndex: number, colIndex: number) {
  const target = cellButtons.get(`${rowIndex}:${colIndex}`)

  if (!target) {
    return
  }
  tabbableCoord.value = { row: rowIndex, col: colIndex }
  target.focus()
}

/**
 * 上下移动时优先选中目标行的同一列，不可用时查找左右最近的可用列
 *
 * @param targetRow 目标行下标
 * @param preferredCol 期望列下标
 * @returns 可用列下标；该行无可用列时返回 -1
 */
function findNearestEnabledCol(targetRow: number, preferredCol: number): number {
  const colCount = allSingleFormat.value
    ? 1
    : matrixFormats.value.length

  if (isCellEnabled(targetRow, preferredCol)) {
    return preferredCol
  }
  for (let distance = 1; distance < colCount; distance += 1) {
    if (preferredCol - distance >= 0 && isCellEnabled(targetRow, preferredCol - distance)) {
      return preferredCol - distance
    }
    if (preferredCol + distance < colCount && isCellEnabled(targetRow, preferredCol + distance)) {
      return preferredCol + distance
    }
  }
  return -1
}

/**
 * 用方向键在网格中移动，支持 Home 和 End
 *
 * @param event 网格容器键盘事件
 */
function handleGridKeydown(event: KeyboardEvent) {
  // 1. 检查网格大小并确定当前焦点所在的行和列
  const rowCount = visibleRows.value.length

  const colCount = allSingleFormat.value
    ? 1
    : matrixFormats.value.length

  if (rowCount === 0 || colCount === 0) {
    return
  }

  const activeEl = document.activeElement instanceof HTMLElement
    ? document.activeElement
    : null

  const rowAttr = activeEl?.dataset.row

  const colAttr = activeEl?.dataset.col

  const currentRow = rowAttr != null
    ? Number(rowAttr)
    : tabbableCoord.value.row

  const currentCol = colAttr != null
    ? Number(colAttr)
    : tabbableCoord.value.col

  // 2. 用左右键在当前行查找下一个可用格式
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    for (let col = currentCol + 1; col < colCount; col += 1) {
      if (isCellEnabled(currentRow, col)) {
        focusCell(currentRow, col)
        return
      }
    }
    return
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    for (let col = currentCol - 1; col >= 0; col -= 1) {
      if (isCellEnabled(currentRow, col)) {
        focusCell(currentRow, col)
        return
      }
    }
    return
  }

  // 3. 上下键跨行寻找同列或最近列的可用格式，Home / End 跳至首末格
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    for (let row = currentRow + 1; row < rowCount; row += 1) {
      const nextCol = findNearestEnabledCol(row, currentCol)

      if (nextCol !== -1) {
        focusCell(row, nextCol)
        return
      }
    }
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    for (let row = currentRow - 1; row >= 0; row -= 1) {
      const nextCol = findNearestEnabledCol(row, currentCol)

      if (nextCol !== -1) {
        focusCell(row, nextCol)
        return
      }
    }
    return
  }
  if (event.key === 'Home') {
    event.preventDefault()

    const targetRow = event.ctrlKey || event.metaKey
      ? 0
      : currentRow

    for (let col = 0; col < colCount; col += 1) {
      if (isCellEnabled(targetRow, col)) {
        focusCell(targetRow, col)
        return
      }
    }
    return
  }
  if (event.key === 'End') {
    event.preventDefault()

    const targetRow = event.ctrlKey || event.metaKey
      ? rowCount - 1
      : currentRow

    for (let col = colCount - 1; col >= 0; col -= 1) {
      if (isCellEnabled(targetRow, col)) {
        focusCell(targetRow, col)
        return
      }
    }
  }
}

/**
 * 单元格获得焦点时，同步更新列头高亮和 Tab 焦点位置
 *
 * @param rowIndex 行下标
 * @param colIndex 列下标
 * @param format 格式编码
 */
function handleCellFocus(rowIndex: number, colIndex: number, format: FileFormat) {
  tabbableCoord.value = { row: rowIndex, col: colIndex }
  activeFormat.value = format
}

/**
 * 禁用状态下阻止点击触发弹层，保留悬停提示
 *
 * @param event 点击事件
 */
function handleTriggerClick(event: MouseEvent) {
  if (isDisabled.value) {
    event.preventDefault()
    event.stopPropagation()
  }
}

/**
 * 打开弹层时同步数据，关闭时清空临时状态
 *
 * @param next 目标开关状态
 */
async function handleOpenChange(next: boolean) {
  if (next && isDisabled.value) {
    setPopoverOpen(false)
    return
  }
  setPopoverOpen(next)
  activeFormat.value = null
  if (!next) {
    cellButtons.clear()
    return
  }

  fixedRecords.value = [...props.records]

  const rows = await templates.load()

  if (!rows || !popoverOpen.value) {
    return
  }

  exportLocale.value = pickDefaultExportLocale(availableLocales.value, undefined, appStore.locale)
  await nextTick()
  tabbableCoord.value = firstFocusableCoord()
}

// 切换导出语言时重新计算首个可聚焦单元格
watch(exportLocale, () => {
  activeFormat.value = null
  tabbableCoord.value = firstFocusableCoord()
})

/**
 * 记住本次选择的格式，按打开弹层时勾选的单据提交导出任务
 *
 * @param row 模板行
 * @param format 目标格式
 */
async function handleQuickExport(row: QuickExportRow, format: FileFormat) {
  if (exportTask.submitting.value) {
    return
  }

  savePreferredExportFormat(
    props.businessModule,
    props.businessType,
    row.code,
    format,
    authStore.userProfile?.id,
  )

  await exportTask.submitDocumentExport(
    () => props.submit({
      templateCode: row.code,
      locale: exportLocale.value,
      formats: [format],
      outputMode: EXPORT_OUTPUT_MODE.EACH,
      recordIds: fixedRecords.value.map(record => record.id),
      brand: null,
      customFields: {},
      watermark: null,
      password: null,
    }),
    {
      count: fixedRecords.value.length,
      message: t('export.quickSubmitted', {
        template: row.name,
        format: t(`file.template.format.${format}`),
      }),
    },
  )
}

/** 关闭快速导出弹层，打开单据导出弹框 */
function handleOpenMore() {
  closePopover()
  emit('more', { locale: exportLocale.value })
}
</script>

<template>
  <Popover :open="popoverOpen" @update:open="handleOpenChange">
    <Tooltip>
      <TooltipTrigger as-child>
        <PopoverTrigger as-child>
          <ActionIconButton
            :label="triggerLabel"
            :tight="false"
            :tooltip="false"
            variant="outline"
            :aria-disabled="isDisabled ? true : undefined"
            :class="isDisabled && 'cursor-not-allowed opacity-50'"
            @click="handleTriggerClick"
          >
            <FileDown aria-hidden="true" />
          </ActionIconButton>
        </PopoverTrigger>
      </TooltipTrigger>
      <TooltipContent>{{ triggerLabel }}</TooltipContent>
    </Tooltip>

    <PopoverContent
      align="end"
      class="w-auto max-w-[min(26rem,calc(100vw-var(--spacing-base)))] min-w-68 p-0"
    >
      <div class="row-between gap-base border-b divider-soft px-base py-tight">
        <span class="text-title-compact">
          {{ t('export.selectedCount', { count: popoverOpen ? fixedRecords.length : props.records.length }) }}
        </span>
        <SegmentedButtonGroup
          v-if="localeOptions.length > 1"
          v-model="exportLocale"
          :options="localeOptions"
        />
      </div>

      <div v-if="templates.loading.value && visibleRows.length === 0" class="option-list p-tight">
        <Skeleton class="h-control w-full" />
        <Skeleton class="h-control w-full" />
        <Skeleton class="h-control w-4/5" />
      </div>

      <p v-else-if="visibleRows.length === 0" class="p-base text-center text-description-muted">
        {{ t('export.noTemplate') }}
      </p>

      <div
        v-else-if="allSingleFormat"
        role="grid"
        :aria-label="t('export.documentTitle')"
        class="option-list p-1"
        @keydown="handleGridKeydown"
      >
        <div
          v-for="(row, rowIndex) in visibleRows"
          :key="row.code"
          role="row"
        >
          <PlainButton
            :ref="element => setCellRef(rowIndex, 0, element)"
            role="gridcell"
            :data-row="rowIndex"
            :data-col="0"
            :tabindex="isTabbableCell(rowIndex, 0) ? 0 : -1"
            :disabled="exportTask.submitting.value"
            class="group/cell option-row h-control w-full table-action-state justify-between"
            @focus="handleCellFocus(rowIndex, 0, row.formats[0]!)"
            @click="handleQuickExport(row, row.formats[0]!)"
          >
            <span class="min-w-0 truncate text-left text-foreground">{{ row.name }}</span>
            <span class="row-inline shrink-0 gap-1 text-caption-muted group-hover/cell:text-primary group-focus-visible/cell:text-primary">
              <Download class="hidden size-3.5 group-hover/cell:block group-focus-visible/cell:block" aria-hidden="true" />
              <span>{{ t(`file.template.format.${row.formats[0]}`) }}</span>
            </span>
          </PlainButton>
        </div>
      </div>

      <div
        v-else
        role="grid"
        :aria-label="t('export.documentTitle')"
        class="option-list p-1"
        @keydown="handleGridKeydown"
      >
        <div role="row" class="grid items-center gap-1 px-tight py-1" :style="matrixGridStyle">
          <span role="presentation" />
          <span
            v-for="format in matrixFormats"
            :key="format"
            role="columnheader"
            :class="cn(
              'text-center text-xs transition-colors',
              activeFormat === format ? 'font-medium text-foreground' : 'text-muted-foreground',
            )"
          >
            {{ t(`file.template.format.${format}`) }}
          </span>
        </div>

        <div
          v-for="(row, rowIndex) in visibleRows"
          :key="row.code"
          role="row"
          class="grid min-h-control items-center gap-1 rounded-md px-tight transition-colors hover:bg-accent has-[:focus-visible]:bg-accent"
          :style="matrixGridStyle"
        >
          <span role="rowheader" class="min-w-0 truncate text-sm text-foreground" :title="row.name">
            {{ row.name }}
          </span>
          <template v-for="(format, colIndex) in matrixFormats" :key="format">
            <PlainButton
              v-if="row.formats.includes(format)"
              :ref="element => setCellRef(rowIndex, colIndex, element)"
              role="gridcell"
              :data-row="rowIndex"
              :data-col="colIndex"
              :tabindex="isTabbableCell(rowIndex, colIndex) ? 0 : -1"
              :aria-label="`${row.name} - ${t(`file.template.format.${format}`)}`"
              :disabled="exportTask.submitting.value"
              class="group/cell mx-auto row-center size-control-tight table-action-state rounded-md"
              @mouseenter="activeFormat = format"
              @mouseleave="activeFormat = null"
              @focus="handleCellFocus(rowIndex, colIndex, format)"
              @blur="activeFormat = null"
              @click="handleQuickExport(row, format)"
            >
              <Download class="hidden size-3.5 group-hover/cell:block group-focus-visible/cell:block" aria-hidden="true" />
              <span
                :class="cn(
                  'block rounded-full group-hover/cell:hidden group-focus-visible/cell:hidden',
                  row.preferredFormat === format ? 'size-2 bg-primary' : 'size-1.5 bg-muted-foreground/45',
                )"
                aria-hidden="true"
              />
            </PlainButton>
            <span v-else role="gridcell" aria-disabled="true" class="size-control-tight" />
          </template>
        </div>
      </div>

      <Separator />

      <div class="p-1">
        <PlainButton
          class="option-row h-control w-full interactive-muted text-description-muted"
          @click="handleOpenMore"
        >
          <SlidersHorizontal class="size-3.5 shrink-0" aria-hidden="true" />
          <span>{{ t('export.moreOptions') }}</span>
        </PlainButton>
      </div>
    </PopoverContent>
  </Popover>
</template>
