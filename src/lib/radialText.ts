import { FabricText, Group as FabricGroup } from 'fabric'
import { resolveDataTextTemplate } from '@/utils/dataSimulator'

interface FabricRadialTextOptions {
  text?: string
  cx?: number
  cy?: number
  radius?: number
  fontSize?: number
  fontFamily?: string
  startAngle?: number // degrees
  direction?: 1 | -1
  inner?: boolean
  charSpacing?: number
  fill: string
}

// 环形文字渲染工具：不依赖外部库，只依赖 fabric
export class FabricRadialText {
  text: string
  cx: number
  cy: number
  radius: number
  fontSize: number
  fontFamily: string
  startAngle: number
  direction: 1 | -1
  inner: boolean
  charSpacing: number
  fill: string

  constructor(options: FabricRadialTextOptions) {
    this.text = options.text || ''
    this.cx = options.cx ?? 227
    this.cy = options.cy ?? 227
    this.radius = options.radius || 100

    this.fontSize = options.fontSize || 24
    this.fontFamily = options.fontFamily || 'Noto Sans SC'

    this.startAngle = options.startAngle ?? 0
    this.direction = options.direction ?? 1
    this.inner = options.inner ?? false
    this.charSpacing = options.charSpacing ?? 0

    this.fill = options.fill
  }

  // 生成环形文字，返回 fabric.Group
  render() {
    const templateText = this.text || ''
    const baseResolvedText = resolveDataTextTemplate(templateText)

    const chars = baseResolvedText.split('')
    const items: FabricText[] = []
    const rad = (deg: number) => (deg * Math.PI) / 180

    // 1. 先创建所有字符测量宽度
    const charObjs = chars.map((c) => {
      return new FabricText(c, {
        fontSize: this.fontSize,
        fontFamily: this.fontFamily,
        originX: 'center',
        originY: 'center',
        fill: this.fill,
      } as any)
    })

    // 计算文字总弧长（用于居中对齐）
    const totalArcLength = charObjs.reduce(
      (sum, obj) => sum + (obj.width || 0) + this.charSpacing,
      0,
    )

    // 起始角度：居中对齐
    const startRad = rad(this.startAngle)
    let angle = startRad - this.direction * (totalArcLength / this.radius) / 2

    // 2. 逐字放置
    for (let i = 0; i < chars.length; i++) {
      const obj = charObjs[i]
      const w = (obj.width || 0) + this.charSpacing

      const deltaAngle = (w / this.radius) * this.direction
      angle += deltaAngle / 2

      const x = this.radius * Math.cos(angle)
      const y = this.radius * Math.sin(angle)
      obj.set({ left: x, top: y } as any)

      let rotateDeg = (angle * 180) / Math.PI + 90 * this.direction
      if (this.inner) rotateDeg += 180

      obj.rotate(rotateDeg)
      items.push(obj)

      angle += deltaAngle / 2
    }

    // 3. 组合成 Group
    // 注意：Fabric 在创建 Group 时会自动计算边界框，并把 items 的坐标转换为相对于边界框中心的局部坐标
    // 所以我们先不设置 left/top，让 Fabric 自动放置
    const group = new FabricGroup(items, {
      originX: 'center',
      originY: 'center',
    } as any)

    // Fabric 按字符边界计算组中心，恢复设计圆心及字符相对圆心的局部坐标。
    group.set({ left: this.cx, top: this.cy, width: 454, height: 454 })
    const radReset = (deg: number) => (deg * Math.PI) / 180
    const startRadReset = radReset(this.startAngle)
    const totalArcLengthReset = items.reduce(
      (sum, obj) => sum + (obj.width || 0) + this.charSpacing,
      0,
    )
    let angleReset = startRadReset - this.direction * (totalArcLengthReset / this.radius) / 2

    items.forEach((obj) => {
      const w = (obj.width || 0) + this.charSpacing
      const deltaAngle = (w / this.radius) * this.direction
      angleReset += deltaAngle / 2

      const x = this.radius * Math.cos(angleReset)
      const y = this.radius * Math.sin(angleReset)
      obj.set({ left: x, top: y } as any)

      angleReset += deltaAngle / 2
    })

    // 通知 Fabric 更新 group 的边界
    ;(group as any).addWithUpdate && (group as any).addWithUpdate()
    group.setCoords && group.setCoords()

    // 附加元数据和更新方法，方便之后根据半径/角度等重新布局
    const meta = {
      radius: this.radius,
      fontSize: this.fontSize,
      fontFamily: this.fontFamily,
      startAngle: this.startAngle,
      direction: this.direction,
      inner: this.inner,
      charSpacing: this.charSpacing,
      text: baseResolvedText,
    }

    ;(group as any).radialMeta = meta

    ;(group as any).updateRadialLayout = function updateRadialLayout() {
      const g: any = this
      const m = g.radialMeta || meta

      const radLocal = (deg: number) => (deg * Math.PI) / 180
      const currentRadius = typeof g.radius === 'number' ? g.radius : m.radius
      // 使用自定义属性 startAngle，而不是 Fabric 的 angle
      const startAngleDeg = typeof g.startAngle === 'number' ? g.startAngle : m.startAngle
      const directionFactor = g.direction === 'counterClockwise' ? -1 : g.direction === 'clockwise' ? 1 : m.direction
      const spacing = m.charSpacing || 0

      const charsLocal = Array.isArray(g._objects) ? g._objects : []

      const totalArcLength = charsLocal.reduce((sum: number, obj: any) => {
        const w = obj.width || (typeof obj.getScaledWidth === 'function' ? obj.getScaledWidth() : 0)
        return sum + w + spacing
      }, 0)

      const startRadLocal = radLocal(startAngleDeg)
      let angleLocal = startRadLocal - directionFactor * (totalArcLength / currentRadius) / 2

      charsLocal.forEach((obj: any) => {
        const w = obj.width || (typeof obj.getScaledWidth === 'function' ? obj.getScaledWidth() : 0)
        const deltaAngle = (w / currentRadius) * directionFactor

        angleLocal += deltaAngle / 2

        const x = currentRadius * Math.cos(angleLocal)
        const y = currentRadius * Math.sin(angleLocal)
        obj.set({ left: x, top: y } as any)

        let rotateDeg = (angleLocal * 180) / Math.PI + 90 * directionFactor
        if (m.inner) rotateDeg += 180

        obj.rotate(rotateDeg)

        angleLocal += deltaAngle / 2
      })
      g.addWithUpdate && g.addWithUpdate()
      g.setCoords && g.setCoords()
    }

    // 统一文本更新：根据新文本增删子对象并重排
    ;(group as any).updateRadialText = function updateRadialText(newText: string, resolvedText = resolveDataTextTemplate(newText)) {
      console.log('[111 updateRadialText] newText (template)', newText)
      const g: any = this
      const m = g.radialMeta || meta

      // 增删字符会触发 Fabric 自动布局，先保存当前圆心。
      const { left, top } = g

      // 更新模板与解析后的文本
      g.textTemplate = newText
      g.text = resolvedText
      if (m) m.text = resolvedText

      const chars = resolvedText.split('')
      const current: any[] = Array.isArray(g._objects) ? g._objects : []

      // 删除多余字符
      if (current.length > chars.length) {
        for (let i = current.length - 1; i >= chars.length; i--) {
          const child = current[i]
          if (!child) continue
          if (typeof g.removeWithUpdate === 'function') {
            g.removeWithUpdate(child)
          } else if (typeof g.remove === 'function') {
            g.remove(child)
          }
        }
      }

      // 增加缺少字符，沿用当前样式
      if (current.length < chars.length) {
        const prevCount = current.length
        const need = chars.length - current.length
        const addedChars = chars.slice(prevCount)
        console.log('[FabricRadialText.updateRadialText] added text:', addedChars.join(''))
        console.log('[FabricRadialText.updateRadialText] added chars array:', addedChars)
        for (let i = 0; i < need; i++) {
          const newIndex = prevCount + i
          console.log('[FabricRadialText.updateRadialText] add char at', newIndex, '=>', chars[newIndex], g.fill || m.fill)
          const child = new FabricText('', {
            fontSize: typeof g.fontSize === 'number' ? g.fontSize : m.fontSize,
            fontFamily: g.fontFamily || m.fontFamily,
            originX: 'center',
            originY: 'center',
            fill: g.fill || m.fill,
          } as any)
          if (typeof g.addWithUpdate === 'function') {
            g.addWithUpdate(child)
          } else if (typeof g.add === 'function') {
            g.add(child)
          } else {
            // 最后兜底（不推荐）：直接推入 _objects，后续 addWithUpdate 会校正
            Array.isArray(g._objects) && g._objects.push(child)
          }
        }
      }

      // 写入每个字符（使用最新的 g._objects）
      const children: any[] = Array.isArray(g._objects) ? g._objects : []
      children.forEach((child: any, index: number) => {
        if (child && typeof child.set === 'function') {
          child.set('text', chars[index] ?? '')
          // 标记脏并重算尺寸，确保 width 可用于角度计算
          child.dirty = true
          if (typeof child.initDimensions === 'function') child.initDimensions()
        }
      })

    
      // 让 Fabric 重算边界并重排
      g.addWithUpdate && g.addWithUpdate()
      g.set({ left, top, width: 454, height: 454 })
      if (typeof g.updateRadialLayout === 'function') {
        g.updateRadialLayout()
      } else {
        g.setCoords && g.setCoords()
      }
    }
   

    return group
  }
}

export default FabricRadialText
