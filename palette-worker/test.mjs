import assert from 'node:assert/strict'
import {render} from './browser.mjs'
const rect = {eleType:'rectangle',left:100,top:227,width:60,height:60,fill:'#ffffff',stroke:'#ffffff',strokeWidth:4,originX:'center',originY:'center'}
const config = {properties:{a:{type:'color',value:'#ffffff'},b:{type:'color',value:'#ffffff'}},elements:[
  {...rect,id:'one',fillProperty:'a',strokeProperty:'b'},
  {...rect,id:'two',left:227},
  {...rect,id:'three',left:350,fillProperty:'a'},
  {...rect,id:'cover',left:115,width:8,height:8,strokeWidth:0},
  {...rect,id:'ambient',left:265,fillProperty:'a',displayStates:{active:false,ambient:true}},
]}
const {base,layers} = await render({config,keys:['a','b']})
const pixel = x => 454*227+x
function decodeMask(layer) {
  const bytes = Buffer.from(layer,'base64'), result = new Uint8Array(454*454*3)
  for(let i=0;i<bytes.length;) {
    const start=bytes.readUInt32LE(i), n=bytes.readUInt16LE(i+4)
    result.set(bytes.subarray(i+6,i+6+n),start)
    i+=6+n
  }
  return result
}
const masks = layers.map(decodeMask)
assert.equal(Buffer.from(base,'base64')[pixel(227)*3],255)
assert.equal(masks[0][pixel(100)*3],255)
assert.equal(masks[0][pixel(350)*3],255)
assert.equal(masks[0][pixel(227)*3],0)
assert.equal(masks[0][pixel(115)*3],0)
assert.equal(masks[0][pixel(265)*3],0)
assert.equal(masks[1][pixel(100)*3],0)
assert.equal(masks[1][pixel(130)*3],255)
console.log('Studio palette OK')

// The hand must point to six throughout extraction, independent of wall time.
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="160"><rect width="8" height="160" fill="red"/></svg>'
const hand = {
  id:'seconds', eleType:'secondHand', left:227, top:147, height:160,
  targetHeight:160, pivotOffsetX:0, pivotOffsetY:80, rotationCenter:{x:227,y:227},
  originX:'center', originY:'center', imageUrl:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
}
const analog = await render({config:{...config,elements:[...config.elements,hand]},keys:['a','b']})
const rgb = Buffer.from(analog.base,'base64')
const offset = (454*320+227)*3
assert.deepEqual([...rgb.subarray(offset,offset+3)],[255,0,0])
console.log('Analog pose OK')

// Garmin tints only ticks with a fill binding. Artwork colors on static dials stay intact.
function dial(eleType, x, fillProperty, opacity = 1) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="454" height="454"><rect x="${x - 12}" y="215" width="24" height="24" fill="red" opacity="${opacity}"/></svg>`
  return { id:eleType+x, eleType, left:227, top:227, fillProperty,
    imageUrl:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64') }
}
const ticks = await render({config:{properties:config.properties,elements:[
  dial('tick12',100,'a'), dial('tick60',180,'b',0.5),
  dial('tick12',260), dial('romans',340,'a'),
]},keys:['a','b']})
const tickBase = Buffer.from(ticks.base,'base64')
const [major, minor] = ticks.layers.map(decodeMask)
const channels = (buffer, x) => [...buffer.subarray(pixel(x)*3, pixel(x)*3+3)]
assert.deepEqual(channels(tickBase,100),[0,0,0])
assert.deepEqual(channels(major,100),[255,255,255])
assert.deepEqual(channels(minor,100),[0,0,0])
assert.deepEqual(channels(major,180),[0,0,0])
assert.deepEqual(channels(minor,180),[128,128,128])
for (const x of [260,340]) {
  assert.deepEqual(channels(tickBase,x),[255,0,0])
  assert.deepEqual(channels(major,x),[0,0,0])
  assert.deepEqual(channels(minor,x),[0,0,0])
}
const builtIn = await render({config:{properties:config.properties,elements:[
  {id:'major',eleType:'tick12',imageUrl:'/assets/analog/dials/ticks-12/tick-12-1.svg',fillProperty:'a'},
  {id:'minor',eleType:'tick60',imageUrl:'/assets/analog/dials/ticks-60/tick-60-1.svg',fillProperty:'b'},
]},keys:['a','b']})
assert.ok(builtIn.layers.every(layer => layer.length > 0))
console.log('Bound tick masks OK')

const radial = await render({config:{
  properties:{ink:{type:'color',value:'#ffffff'}},
  elements:[{id:'arc',eleType:'radialText',left:227,top:227,originX:'center',originY:'center',
    angle:225,radius:174,direction:'clockwise',fontSize:24,fontFamily:'sans-serif',
    textTemplate:'"123"',fill:'#ffffff',fillProperty:'ink'}],
},keys:['ink']})
assert.ok(radial.layers[0].length > 0, 'radial glyphs must follow their bound fill')

const fourth = await render({config:{properties:config.properties,elements:[
  {...hand,id:'fourth',eleType:'fourthHand',fourthMode:0},
]},keys:['a','b']})
const face = Buffer.from(fourth.base,'base64')
assert.ok(face.some((v,i)=>i%3===0 && v===255 && face[i+1]===0 && face[i+2]===0),
  'the fourth hand must appear in the base image')
