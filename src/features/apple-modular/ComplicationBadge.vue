<script setup lang="ts">
import { computed, ref } from 'vue'
import { complicationImageUrl } from './complicationImages'
import type { ComplicationFamily, SystemComplication } from './systemComplications'
const props = defineProps<{ family?: ComplicationFamily; item?: SystemComplication; mode?: 'custom' | 'off'; rectangular?: boolean }>()
const failedUrl = ref('')
const imageUrl = computed(() => (props.mode ? undefined : complicationImageUrl(props.item?.id, props.family ?? (props.rectangular ? 'rectangular' : 'circular'))))
const showImage = computed(() => imageUrl.value && failedUrl.value !== imageUrl.value)
</script>
<template>
  <div class="badge" :class="[mode, { rectangular, 'image-preview': showImage }]" :style="{ '--accent': item?.color || '#28afe0' }" aria-hidden="true">
    <img v-if="showImage" :key="imageUrl" :src="imageUrl" alt="" class="native-image" @error="failedUrl = imageUrl || ''" />
    <span v-else-if="mode === 'custom'" class="plus">+</span>
    <svg v-else-if="item?.glyph === 'rings'" viewBox="0 0 72 72">
      <g fill="none" stroke-width="6" transform="rotate(-90 36 36)">
        <circle cx="36" cy="36" r="27" stroke="#521126" />
        <circle cx="36" cy="36" r="27" stroke="#fa285a" stroke-dasharray="143 170" stroke-linecap="round" />
        <circle cx="36" cy="36" r="19" stroke="#243a05" />
        <circle cx="36" cy="36" r="19" stroke="#b0ff00" stroke-dasharray="95 120" stroke-linecap="round" />
        <circle cx="36" cy="36" r="11" stroke="#064b51" />
        <circle cx="36" cy="36" r="11" stroke="#00dced" stroke-dasharray="55 70" stroke-linecap="round" />
      </g>
    </svg>
    <svg v-else-if="item?.glyph === 'mindfulness'" viewBox="0 0 72 72">
      <g fill="#65dbc622" stroke="#79e7d1" stroke-width="2.5"><ellipse v-for="angle in [0, 60, 120]" :key="angle" cx="36" cy="36" rx="12" ry="24" :transform="`rotate(${angle} 36 36)`" /></g>
    </svg>
    <svg
      v-else-if="item && ['heart', 'wave', 'timer', 'clock'].includes(item.glyph)"
      viewBox="0 0 72 72"
      fill="none"
      :stroke="item.color"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round">
      <path v-if="item.glyph === 'heart'" d="M36 55S13 42 13 27C13 14 29 12 36 24C43 12 59 14 59 27C59 42 36 55 36 55Z" />
      <path v-else-if="item.glyph === 'wave'" d="M10 38H23L28 21L35 52L41 29L46 38H62" />
      <template v-else>
        <circle cx="36" cy="38" r="22" />
        <path d="M36 24V38L46 44" />
        <path v-if="item.glyph === 'timer'" d="M30 10H42M36 10V16M53 19L57 15" />
      </template>
    </svg>
    <svg v-else-if="rectangular && item?.glyph === 'sun'" viewBox="0 0 72 72" fill="none" :stroke="item.color" stroke-width="3" stroke-linecap="round">
      <circle cx="36" cy="36" r="12" />
      <path d="M36 10V17M36 55V62M10 36H17M55 36H62M18 18L23 23M49 49L54 54M18 54L23 49M49 23L54 18" />
    </svg>
    <template v-else-if="item">
      <svg v-if="['gauge', 'temperature', 'sun'].includes(item.glyph)" class="gauge" viewBox="0 0 72 72">
        <path d="M17 58A29 29 0 1 1 55 58" fill="none" stroke="#303435" stroke-width="4" stroke-linecap="round" />
        <path d="M17 58A29 29 0 1 1 64 36" fill="none" :stroke="item.color" stroke-width="4" stroke-linecap="round" />
      </svg>
      <div class="reading">
        <small v-if="item.glyph === 'date'">{{ item.id === 'calendar' ? '周日' : item.detail }}</small>
        <strong>{{ item.id === 'calendar' ? '06' : item.value }}</strong>
        <small v-if="item.glyph !== 'date'">
          {{ item.id === 'temperature' ? '12° 21°' : item.id === 'uv' ? 'UV' : item.id === 'battery' ? '%' : item.id === 'weather' ? '晴' : item.id === 'wind' ? 'km/h' : item.detail }}
        </small>
      </div>
    </template>
    <div v-if="rectangular && item && !showImage" class="wide-reading">
      <small :style="{ color: item.color }">{{ item.name }}</small>
      <strong>{{ item.value }}</strong>
      <span>{{ item.detail }}</span>
    </div>
  </div>
</template>
<style scoped>
.native-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.image-preview {
  border-radius: 0;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}
.badge {
  --accent: #28afe0;
  position: relative;
  width: 68px;
  height: 68px;
  flex: none;
  border: 2px solid #85878a;
  border-radius: 50%;
  background: #050505;
  color: white;
  box-shadow: inset 0 0 0 2px #111;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.badge svg {
  width: 100%;
  height: 100%;
}
.badge.custom {
  background: #28afe0;
  box-shadow: none;
  border-color: #a4bbc3;
}
.badge.off {
  border-color: #ffbc00;
}
.plus {
  font: 300 36px sans-serif;
}
.reading {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.05;
  z-index: 1;
}
.reading strong {
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -1px;
}
.reading small {
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  color: var(--accent);
  margin-top: 3px;
}
.gauge {
  position: absolute;
  inset: 0;
}
.rectangular {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
  justify-content: flex-start;
  gap: 18px;
  box-shadow: none;
}
.rectangular > svg,
.rectangular > .reading {
  width: 66px;
  flex: none;
}
.rectangular > .gauge {
  display: none;
}
.wide-reading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.wide-reading small {
  font-size: 12px;
}
.wide-reading strong {
  font-size: 28px;
}
.wide-reading span {
  font-size: 12px;
  color: #b4b7bd;
}
</style>
