import type { ClassValue } from 'clsx'
import { clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** 仅登记会经由 `cn()` 与底层组件默认类冲突、需要互相清除的自定义类分组 */
type CustomClassGroupId =
  | 'layout-row'
  | 'layout-row-justify'
  | 'layout-col'
  | 'option-row'
  | 'text-title'
  | 'text-muted-preset'

/**
 * 扩展 tailwind-merge（普通的背景、卡片、状态等 @utility 不需要写在这里）：
 * 1. theme.spacing：登记自定义间距与控件高度 Token，让 `p-base` 覆盖 `p-6`、`h-control` 覆盖 `h-9`
 * 2. classGroups：给会传入组件 `class` 并与组件自带原子类冲突的自定义短代码分组
 * 3. conflictingClassGroups：声明“后者覆盖前者”的互斥关系，避免 `grid` 与 `col` 等同类样式同时残留
 */
const twMerge = extendTailwindMerge<CustomClassGroupId>({
  extend: {
    theme: {
      spacing: [
        'tight',
        'base',
        'loose',
        'shell',
        'control-tight',
        'control',
        'control-spacious',
        'control-prominent',
      ],
    },
    classGroups: {
      // 视口安全最大宽度，确保覆盖 DialogContent 等默认 max-w 类
      'max-w': ['max-w-viewport-shell', 'max-w-viewport-base'],
      // 横向与纵向弹性布局短代码（不带主轴对齐）
      'layout-row': ['row', 'row-inline'],
      // 带 justify 对齐的横向布局短代码
      'layout-row-justify': ['row-between', 'row-center'],
      'layout-col': ['col'],
      // 选项行基础类（含选单、列表与下拉行）
      'option-row': [
        'option-row',
        'choice-row',
        'select-option-row',
      ],
      // 标题字号预设（含字号、字重、前景色）
      'text-title': [
        'text-title-compact',
        'text-title',
        'text-title-lg',
        'text-title-page',
      ],
      // 辅助说明与标签预设
      'text-muted-preset': [
        'text-label-muted',
        'text-description-muted',
        'text-caption-muted',
      ],
    },
    conflictingClassGroups: {
      // 出现 grid / hidden / flex 等原 display 类时，清掉前面的 row / col
      'display': [
        'layout-row',
        'layout-row-justify',
        'layout-col',
      ],
      'layout-row': [
        'layout-row-justify',
        'layout-col',
        'display',
        'flex-direction',
        'align-items',
      ],
      'layout-row-justify': [
        'layout-row',
        'layout-col',
        'display',
        'flex-direction',
        'align-items',
        'justify-content',
      ],
      'layout-col': [
        'layout-row',
        'layout-row-justify',
        'display',
        'flex-direction',
      ],
      // 选项行覆盖 shadcn 默认布局、间距、圆角与字号
      'option-row': [
        'layout-row',
        'layout-row-justify',
        'layout-col',
        'display',
        'flex-direction',
        'align-items',
        'gap',
        'rounded',
        'px',
        'pl',
        'pr',
        'py',
        'font-size',
      ],
      'text-title': [
        'text-muted-preset',
        'font-size',
        'font-weight',
        'text-color',
      ],
      'text-muted-preset': [
        'text-title',
        'font-size',
        'text-color',
      ],
    },
  },
})

/**
 * 合并类名，并以后传入的 Tailwind 类覆盖冲突项
 * @param inputs 需要合并并消除 Tailwind 冲突的类名输入
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
