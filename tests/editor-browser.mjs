import {createRequire} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {chromium}=require(require.resolve('playwright',{paths:[process.cwd(),resolve('../wristo-store')]}))
const catalog={catalogVersion:12,dataTypeOptions:[{valueCode:0,metricSymbol:':FIELD_TYPE_HEART_RATE',category:'field',settingsLabel:{eng:'Heart Rate',zhs:'心率'},label:{eng:{short:'HR',medium:'Heart',long:'Heart Rate'},zhs:'心率'},unitKey:'heart_rate',iconUnicode:'0061',defaultValue:'0',isActive:1,sortOrder:10,dialMode:null,dialMin:null,dialMax:null,dialGoalSource:null}],unitDefinitions:[{unitKey:'heart_rate',name:'Heart rate',defaultVariant:'bpm',selectionPolicy:{type:'fixed',variant:'bpm'},variants:{bpm:{aliases:['bpm'],label:{eng:'bpm',zhs:'次/分'}}},isActive:1,sortOrder:10,description:null}]}
const user={id:777,username:'Regression',roles:[{roleCode:'ROLE_ADMIN'}],device:{deviceId:'fenix847mm',resolutionWidth:454,resolutionHeight:454,displayName:'Local test'}}
const configJson={name:'Regression',width:454,height:454,elements:[{id:'box1',eleType:'rectangle',left:180,top:180,width:80,height:70,fill:'#00ff00',originX:'center',originY:'center'}],properties:{},orderIds:['box1']}
const browser=await chromium.launch({headless:true})
try{
const page=await browser.newPage({viewport:{width:1500,height:940},locale:'en-US'})
page.setDefaultTimeout(4500)
const errors=[];let calls=0
page.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
page.on('console',msg=>{if(msg.type()==='error')console.log('console',msg.text().slice(0,180))})
await page.addInitScript(user=>localStorage.setItem('wristo-user',JSON.stringify({token:'local-only',userInfo:user})),user)
await page.route('**/*',async route=>{
 const u=new URL(route.request().url()), p=u.pathname
 const file=resolve('dist','.'+p)
 if(u.origin==='https://studio.test'&&file.startsWith(resolve('dist')+'/')&&existsSync(file)&&/\.\w+$/.test(file))return route.fulfill({path:file})
 if(route.request().resourceType()==='document'&&u.origin==='https://studio.test')return route.fulfill({path:'dist/app.html'})
 if(!['fetch','xhr'].includes(route.request().resourceType()))return route.abort()
 console.log(route.request().method(),p)
 let data=[]
 if(p.endsWith('/users/info')) data=user
 if(p.endsWith('/data-catalog'))data=catalog
 if(p.includes('/design/uid/'))data={id:1,userId:777,product:{appId:123,name:'Regression'},name:'Regression',designUid:'test123',version:1,configJson}
 if(p.endsWith('/prices'))data={WATCHFACE_ADJUST:5}
 if(p.endsWith('/studio-credits'))data={balance:100}
 if(p.includes('/adjustments')){
 const req=route.request().postDataJSON()
 if(req){calls++;console.log('AI',JSON.stringify(req.selectedIds))}
 data={id:'job1',projectId:'test123',status:'succeeded',creditCost:5,result:{summary:'Move right',changes:[{id:'box1',patch:{left:210}}]}}
 }
 if(p.endsWith('/capabilities'))data={WATCHFACE_ADJUST:true}
 return route.fulfill({json:{code:0,data},headers:{'access-control-allow-origin':'https://studio.test','access-control-allow-credentials':'true'}})
})
await page.goto('https://studio.test/design?id=test123')
const loc=selector=>page.locator(selector)
const text=t=>page.getByText(t,{exact:true}).first()
const click=async t=>{console.log('STEP',t);await text(t).click()}
const close=async()=>{await page.keyboard.press('Escape');await loc('.el-dialog:visible').waitFor({state:'hidden'})}
await text('History').waitFor()
if(await text('OK').isVisible())await click('OK')
if(await loc('.accept-button').isVisible())await loc('.accept-button').click()
await loc('.layer-search').fill('rect')
assert.equal(await loc('.layer-row:visible').count(),1)
await loc('.layer-search').fill('')
await loc('.display-tab').last().click()
await loc('.display-tab').first().click()
await click('Rectangle')
await text('X 180 · Y 180').waitFor()
await click('Screen sizes')
assert.equal(await loc('figure img').count(),6)
for (const width of [454,416,390,360,260,240])assert.ok(await loc('figure img[alt="'+width+'"]').evaluate(img=>img.naturalWidth===Number(img.alt)))
await loc('.preview').first().click()
await loc('figure.expanded').waitFor()
await close()
await click('My components')
await loc('.contents input').fill('Reusable')
await click('Save selection')
await click('Insert')
await page.waitForFunction(()=>document.querySelectorAll('.layer-row').length===3)
await text('Saved locally').waitFor()
await click('History')
await click('Restore')
await page.waitForFunction(()=>document.querySelectorAll('.layer-row').length===2)
await loc('.history-button').last().click()
await page.waitForFunction(()=>document.querySelectorAll('.layer-row').length===3)
await loc('.history-button').first().click()
await page.waitForFunction(()=>document.querySelectorAll('.layer-row').length===2)
await click('Rectangle')
await click('✦ AI Adjust')
await loc('textarea#ai-adjust-prompt').fill('Move right')
await loc('.ai-adjust .send').click()
await click('Apply')
await click('Properties')
await text('X 210 · Y 180').waitFor()
assert.equal(calls,1)
await click('Save')
await page.waitForTimeout(500)
console.log((await page.locator('body').innerText()).slice(0,800))
assert.deepEqual(errors,[])
} catch(e) {console.log((await browser.contexts()[0].pages()[0].locator('body').innerText()).slice(-850));throw e}finally{await browser.close()}
