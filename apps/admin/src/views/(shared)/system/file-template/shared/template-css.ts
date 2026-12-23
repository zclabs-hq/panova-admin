/** 可在单据正文上设置的 CSS 属性，与后端 TemplateStylesheet 对应 */
const FORMATTING_PROPERTIES = [
  /^(?:margin|padding)(?:-[a-z-]+)?$/,
  /^(?:line-height|letter-spacing|word-spacing|white-space|color|background-color)$/,
  /^font-(?:size|weight|style|family)$/,
  /^text-(?:align|indent|decoration|transform)$/,
  /^(?:vertical-align|table-layout|border-collapse|border-spacing)$/,
  /^(?:min-|max-)?(?:width|height)$/,
  /^border(?:-(?:top|right|bottom|left))?(?:-(?:width|color|style|radius))?$/,
  /^break-(?:inside|after|before)$/,
]

/**
 * 浏览器需要能识别声明的值，受支持的属性仅调整排版
 * @param declaration 单条 CSS 声明
 */
function isFormattingDeclaration(declaration: string) {
  const colon = declaration.indexOf(':')

  const property = declaration.slice(0, colon).trim().toLowerCase()

  const value = declaration.slice(colon + 1).replace(/!\s*important$/i, '').trim()

  return FORMATTING_PROPERTIES.some(pattern => pattern.test(property))
    && /^[a-z\d#.,%+*/()\s-]+$/i.test(value)
    && CSS.supports(property, value)
}

/**
 * 去掉注释并检查规则，输入未完成时不应用到编辑页面
 * @param source 当前模板的 CSS
 */
export function parseTemplateCss(source: string): string | null {
  if (source.length > 16384)
    return null

  const css = source.replace(/\/\*[\s\S]*?\*\//g, ' ').trim()

  const rules = /([\w\s.#,:()&*+>~-]+)\{([^{}]*)\}/gy

  let end = 0

  for (const rule of css.matchAll(rules)) {
    const selector = rule[1]?.trim()

    const declarations = (rule[2] ?? '').split(';').map(part => part.trim()).filter(Boolean)

    if (!selector || !CSS.supports(`selector(:is(${selector}))`) || !declarations.every(isFormattingDeclaration)) {
      return null
    }
    end = rule.index + rule[0].length
  }
  return end === css.length
    ? css
    : null
}
