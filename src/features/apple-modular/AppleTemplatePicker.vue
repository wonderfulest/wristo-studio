<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
const route = useRoute()
const router = useRouter()
function selectModular() {
  void router.push({ path: '/apple-watch/modular', query: { new: crypto.randomUUID(), name: typeof route.query.name === 'string' ? route.query.name : '我的 Modular' } })
}
</script>
<template>
  <main class="templates">
    <header>
      <p>WRISTO STUDIO / APPLE WATCH</p>
      <h1>选择系统表盘模板</h1>
      <p>从固定布局开始，在苹果画布中编辑每个复杂功能。</p>
    </header>
    <div class="filters">
      <span class="selected">Apple Watch</span>
      <span>系统模板</span>
    </div>
    <section>
      <button class="template-card" @click="selectModular">
        <div class="face">
          <span class="circle top"></span>
          <strong>10:09</strong>
          <span class="rectangle"></span>
          <div class="bottom">
            <i></i>
            <i></i>
            <i></i>
          </div>
        </div>
        <h2>Modular</h2>
        <p>数字时间 · 一个矩形与四个圆形复杂功能</p>
        <span class="open">进入苹果 Canvas →</span>
      </button>
    </section>
    <p class="note">首版支持 Modular。系统时间与位置固定，复杂功能内容可独立编辑。</p>
  </main>
</template>
<style scoped>
.templates {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 48px 6vw;
  background: #f5f6f8;
  color: #20272c;
  font:
    14px -apple-system,
    BlinkMacSystemFont,
    sans-serif;
}
header p {
  color: #637783;
  line-height: 1.7;
}
header p:first-child {
  font-size: 11px;
  letter-spacing: 2px;
}
h1 {
  font-size: 30px;
  margin: 18px 0;
}
.filters {
  display: flex;
  gap: 16px;
  border-top: 1px solid #dde3e8;
  margin-top: 32px;
  padding: 24px 0;
}
.filters span {
  padding: 10px 20px;
  border-radius: 24px;
  background: #e9edf0;
}
.filters .selected {
  background: #dceef4;
  color: #125b72;
}
.template-card {
  font: inherit;
  cursor: pointer;
  text-align: left;
  padding: 28px;
  width: 300px;
  border: 1px solid #dde3e8;
  border-radius: 18px;
  background: white;
  color: inherit;
}
.template-card:hover {
  border-color: #1686a6;
  box-shadow: 0 6px 24px #125b7210;
}
.face {
  position: relative;
  width: 150px;
  height: 182px;
  border: 5px solid #747b80;
  border-radius: 30px;
  background: black;
  margin: 0 auto 26px;
}
.face strong {
  position: absolute;
  right: 12px;
  top: 20px;
  color: white;
  font-size: 28px;
  font-weight: 400;
}
.circle,
.bottom i {
  width: 33px;
  height: 33px;
  border: 1px dashed #858b90;
  border-radius: 50%;
  display: block;
}
.top {
  position: absolute;
  top: 21px;
  left: 12px;
}
.rectangle {
  position: absolute;
  top: 72px;
  left: 12px;
  width: 124px;
  height: 48px;
  border: 1px dashed #858b90;
  border-radius: 4px;
}
.bottom {
  position: absolute;
  bottom: 15px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: space-between;
}
h2 {
  font-size: 21px;
  margin: 0 0 10px;
}
.template-card p,
.note {
  color: #65747d;
  line-height: 1.7;
}
.open {
  display: block;
  color: #155e75;
  margin-top: 20px;
  font-weight: 600;
}
.note {
  margin-top: 30px;
}
</style>
