<script setup lang="ts">
import '@fontsource/roboto-condensed/700.css'
import { photoAppearance, photoFonts, photoSample } from './photoAppearance'
import { computed } from 'vue'
import { appleTemplate, labels, meridianTicks, slotDefinition, type Position } from './appleTemplates'
import { symbolText, type ModularDesign } from './modularDesign'
import { systemComplication } from './systemComplications'
import ComplicationBadge from './ComplicationBadge.vue'
const props = defineProps<{ design: ModularDesign; selected?: Position; schematic?: boolean; photoIndex?: number }>()
const emit = defineEmits<{ (e: 'select', position: Position): void }>()
const template = computed(() => appleTemplate(props.design.template))
const appearance = computed(() => photoAppearance(props.design))
const photo = computed(() => props.design.photos?.[props.photoIndex || 0]?.data)
function style(position: Position) {
  const def = slotDefinition(props.design.template, position)!
  const [x, y, w, h] = def.box
  return { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: def.family === 'rectangular' ? '12px' : '50%' }
}
</script>
<template>
  <div class="apple-face" :class="{ light: template.light, meridian: template.id === 'meridian' }">
    <img v-if="photo" class="photo" :src="photo" alt="表盘照片" />
    <div v-else-if="template.clock === 'photos'" class="photo-placeholder"></div>
    <svg v-if="template.id === 'meridian'" class="dial" viewBox="0 0 308 368" aria-hidden="true">
      <line v-for="(tick, i) in meridianTicks" :key="i" :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2"
        :stroke="tick.hour ? '#111' : '#99999e'" :stroke-width="tick.hour ? 5.5 : 1.5" stroke-linecap="round" />
    </svg>
    <svg v-else-if="template.dial" class="dial" viewBox="0 0 308 368" aria-hidden="true">
      <circle :cx="template.dial[0]" :cy="template.dial[1]" :r="template.dial[2]" :fill="template.light ? '#f1f0e9' : '#141416'" />
      <g v-for="i in 60" :key="i" :transform="`rotate(${i * 6} ${template.dial[0]} ${template.dial[1]})`">
        <line
          :x1="template.dial[0]"
          :x2="template.dial[0]"
          :y1="template.dial[1] - template.dial[2] + 5"
          :y2="template.dial[1] - template.dial[2] + (i % 5 === 0 ? 16 : 9)"
          :stroke="template.light ? '#454545' : '#d4d4d4'"
          :stroke-width="i % 5 === 0 ? 3 : 1" />
      </g>
    </svg>
    <div v-if="template.clock === 'photos'" class="photo-clock" :style="{ color: appearance.color, fontFamily: photoFonts[appearance.font] }">
      <small>{{ photoSample(appearance.top) }}</small>
      <strong>10:58</strong>
      <small>{{ photoSample(appearance.bottom) }}</small>
    </div>
    <div v-else-if="template.time" class="time" :style="{ left: `${template.time[0]}px`, top: `${template.time[1]}px`, fontSize: `${template.time[2]}px` }">
      <small v-if="design.showDate">WED 2</small>
      <strong>10:10</strong>
    </div>
    <component
      :is="schematic ? 'div' : 'button'"
      v-for="s in design.slots"
      :key="s.position"
      class="face-slot"
      :class="{ selected: selected === s.position, offSlot: s.source === 'off', rectangular: slotDefinition(design.template, s.position)?.family === 'rectangular', extraLarge: slotDefinition(design.template, s.position)?.family === 'extraLarge', schematic }"
      :style="{ ...style(s.position), color: s.color }"
      :aria-label="`编辑${labels[s.position]}`"
      @click="emit('select', s.position)">
      <template v-if="!schematic">
        <ComplicationBadge v-if="s.source === 'system'" :item="systemComplication(s.systemId)" :family="slotDefinition(design.template, s.position)?.family" :rectangular="slotDefinition(design.template, s.position)?.family === 'rectangular'" />
        <span v-else-if="s.source === 'off'" class="off">关闭</span>
        <span v-else-if="s.kind === 'symbol'" class="symbol">{{ symbolText[s.symbol] }}</span>
        <template v-else>
          <small>{{ s.title }}</small>
          <strong>{{ s.kind === 'progress' ? `${Math.round(s.progress * 100)}%` : s.text }}</strong>
          <progress v-if="s.kind === 'progress'" :value="s.progress" max="1" />
        </template>
      </template>
    </component>
    <svg v-if="template.dial" class="hands" viewBox="0 0 308 368" aria-hidden="true">
      <g :transform="`translate(${template.dial[0]} ${template.dial[1]})`" :stroke="template.light ? '#161616' : 'white'" stroke-linecap="round">
        <line x1="0" y1="8" x2="0" :y2="-template.dial[2] * 0.5" transform="rotate(305)" stroke-width="7" />
        <line x1="0" y1="8" x2="0" :y2="-template.dial[2] * 0.75" transform="rotate(60)" stroke-width="5" />
        <line v-if="template.id === 'meridian'" x1="0" y1="-16" x2="0" y2="164" stroke="#ed4642" stroke-width="1.5" />
        <line v-else :x1="-template.dial[2] * 0.86" y1="0" x2="18" y2="0" stroke="#fa5555" stroke-width="1.5" />
        <circle r="4" fill="#fa5555" stroke="none" />
      </g>
    </svg>
  </div>
</template>
<style scoped>
.extraLarge :deep(.badge) { width: 100%; height: 100%; }
.extraLarge :deep(.reading strong) { font-size: 56px; }
.extraLarge :deep(.reading small) { font-size: 20px; }
.apple-face {
  width: 308px;
  height: 368px;
  position: relative;
  overflow: hidden;
  background: #000;
  color: white;
  border-radius: 42px;
}
.photo-clock {
  position: absolute;
  top: 32px;
  left: 12px;
  right: 12px;
  text-align: center;
  text-shadow: 0 1px 6px #0007;
}
.photo-clock small {
  display: block;
  min-height: 25px;
  font: 500 20px/25px sans-serif;
}
.photo-clock strong {
  display: block;
  font-size: 94px;
  line-height: 1.05;
  font-weight: 700;
  letter-spacing: -4px;
  margin: 3px 0 6px;
}
.photo,
.dial,
.hands,
.photo-placeholder {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.photo {
  object-fit: cover;
}
.photo-placeholder {
  display: grid;
  place-items: center;
  color: #8c969f;
  background: #000;
  font-size: 16px;
}
.dial,
.hands {
  pointer-events: none;
}
.hands {
  z-index: 3;
}
.time {
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
  text-align: center;
  line-height: 1;
  text-shadow: 0 1px 6px #0007;
}
.time strong {
  font-weight: 500;
  letter-spacing: -2px;
}
.time small {
  display: block;
  font-size: 14px;
  margin-bottom: 5px;
}
.face-slot {
  box-sizing: border-box;
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 5px;
  border: 1px dashed #777;
  background: transparent;
  overflow: hidden;
  cursor: pointer;
  font: inherit;
}
.face-slot.selected {
  border: 2px solid #29b4e6;
  box-shadow: 0 0 0 2px #29b4e633;
}
.face-slot small {
  font-size: 10px;
}
.face-slot strong {
  font-size: 16px;
}
.face-slot small,
.face-slot strong {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rectangular {
  align-items: flex-start;
  padding: 12px;
}
.rectangular strong {
  font-size: 20px;
}
.face-slot progress {
  width: 80%;
  height: 5px;
  accent-color: currentColor;
}
.symbol {
  font-size: 32px;
}
.off {
  color: #888;
  font-size: 11px;
}
.light .face-slot {
  background: #000;
}
.meridian {
  border-radius: 64px;
  background: #eeeef0;
}
.meridian .face-slot:not(.selected) { border-color: transparent; }
.meridian .face-slot.offSlot { background: transparent; }
.meridian .face-slot.offSlot:not(.selected) { border-color: #999; }
.meridian .hands { filter: drop-shadow(0 0 1px white); }
</style>
