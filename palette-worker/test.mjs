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
const masks = layers.map(layer => {
  const bytes = Buffer.from(layer,'base64'), result = new Uint8Array(454*454*3)
  for(let i=0;i<bytes.length;) {
    const start=bytes.readUInt32LE(i), n=bytes.readUInt16LE(i+4)
    result.set(bytes.subarray(i+6,i+6+n),start)
    i+=6+n
  }
  return result
})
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
