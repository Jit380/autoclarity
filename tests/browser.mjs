import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
import {key,fields} from '../js/domain.js'
const require=createRequire(import.meta.url)
const base=(process.env.BASE_URL || 'http://127.0.0.1:8214/').replace(/\/?$/,'/')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH, args:['--no-sandbox','--disable-dev-shm-usage']})
const context=await browser.newContext({viewport:{width:1280,height:900}})
const page=await context.newPage()
const failures=[]
page.on('pageerror',e=>failures.push(e.message))
page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)failures.push(r.url()+' '+r.status())})
const test=async(name,fn)=>{await fn();console.log('PASS '+name)}
const click=async id=>page.locator('#'+id).click()
const snap=process.env.SCREEN_DIR
if(snap) await mkdir(snap,{recursive:true})
const fixture={schemaVersion:1,repairId:'cabin-air-filter-replacement',partsCents:4800,laborCents:10800,feeCents:800,quotedTotalCents:16400,questionIds:['labor-basis','approval-limit','diagnostic-charge']}
async function visit(file){await page.goto(base+file);await page.locator('#app').first().count()}
async function audit(){
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
 const issues=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>v.id+': '+v.nodes.map(n=>n.target).join(',')))
 assert.deepEqual(issues,[])
}
async function tabTo(selector,back=false){
 const target=page.locator(selector).first()
 for(let i=0;i<80;i++){
   if(await target.evaluate(el=>el===document.activeElement))return
   await page.keyboard.press(back?'Shift+Tab':'Tab')
 }
 throw new Error('Keyboard route unreachable: '+selector)
}
async function clearSaved(){await page.locator('#clear').click();await page.locator('#confirm-clear').click()}
const row = id => '[data-repair-id="'+id+'"]'
async function chooseDashboard(id) {
  await page.locator('#catalog-view').waitFor({state:'attached'})
  if (await page.locator('#catalog-view').isVisible()) await page.locator(row(id)).click()
}
async function openDecision() {
  const panel = page.locator('#decision-tools')
  if (await panel.count() && await panel.getAttribute('open')===null) await panel.locator('summary').click()
}
try {
 await test('homepage links reach both versions and saved estimate',async()=>{
   for(const mode of ['dashboard','guided','saved']){
     await visit('index.html')
     await page.locator('header nav a[href="'+mode+'.html"]').click()
     await page.locator(mode==='dashboard'?'#picker-title':'#app .panel').first().waitFor()
   }
 })
 for(const mode of ['dashboard','guided']){
   const guided=mode==='guided'
   await visit(mode+'.html')
   await test(mode+' error identification, repair education, cost correction and selected questions',async()=>{
     if(guided) {
       await click('next')
       assert.match(await page.locator('#repair-error').innerText(),/Choose/)
       await page.selectOption('#repair',fixture.repairId)
     } else {
       await chooseDashboard(fixture.repairId)
       await openDecision()
       await page.getByText('About this repair',{exact:true}).click()
     }
     assert.match(await page.locator('#meaning').innerText(),/dust/)
     if(snap)await page.screenshot({path:snap+'/'+mode+'.png'})
     if(guided){await click('next');await click('back');assert.equal(await page.inputValue('#repair'),fixture.repairId);await click('next')}
     await click('known-charges')
     for(const [i,v] of ['48','108','0','164'].entries())await page.fill('#'+fields[i],v)
     assert.match(await page.locator('#difference').innerText(),/8.00 below/)
     await page.fill('#partsCents','1.999')
     await click(guided?'next':'save')
     assert.equal(await page.locator('#partsCents').getAttribute('aria-invalid'),'true')
     await page.fill('#partsCents','48')
     await page.fill('#feeCents','8')
     assert.match(await page.locator('#difference').innerText(),/match/)
     if(guided)await click('next')
     await click(guided?'next':'save')
     assert.match(await page.locator('#questions-error').innerText(),/Choose/)
     for(const id of fixture.questionIds) await page.check('[value="'+id+'"]')
     if(guided)await click('next')
     await click('edit1')
     assert.equal(await page.inputValue('#laborCents'),'108')
     if(guided){await click('next');await click('next')}
     await click('save')
     assert.match(await page.locator('#notice').innerText(),/saved/)
   })
   await test(mode+' refresh, cross-version exact retrieval and clear',async()=>{
     await page.reload()
     await page.locator('header nav a[href="'+(guided?'dashboard':'guided')+'.html"]').click()
     await page.locator('header nav a[href="saved.html"]').click()
     await page.locator('#clear').waitFor()
     assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),fixture)
     const txt=await page.locator('#app').innerText()
     for(const value of ['Cabin air filter replacement','$48.00','$108.00','$8.00','$164.00','How did you calculate the labor charge?','Will you contact me for approval','Will I owe a diagnostic charge'])assert.ok(txt.includes(value),value)
     await clearSaved();await page.reload();await page.getByText('No saved estimate yet').waitFor()
   })
   await test(mode+' keyboard-only journey, reverse focus, save and retrieval',async()=>{
     await visit(mode+'.html')
     const act=async(selector)=>{await tabTo(selector);await page.keyboard.press('Enter')}
     if(guided){await tabTo('#repair');await page.keyboard.press('ArrowDown');await act('#next')}
     else await act(row(fixture.repairId))
     await tabTo('#quotedTotalCents');await page.keyboard.type('164')
     await act('#known-charges')
     for(const [i,v] of ['48','108','8'].entries()){await tabTo('#'+fields[i]);await page.keyboard.type(v)}
     await tabTo('#laborCents',true);await tabTo('#feeCents')
     if(guided)await act('#next')
     if(!guided)await act('#decision-tools > summary')
     await tabTo('[value="labor-basis"]');await page.keyboard.press('Space')
     if(guided)await act('#next')
     await act('#save');await page.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('saved'))
     await page.reload();await act('header nav a[href="saved.html"]');await page.locator('#clear').waitFor();await act('#clear');await tabTo('#confirm-clear',true);await page.keyboard.press('Enter')
     await page.getByText('Saved estimate cleared.').waitFor()
   })
   await test(mode+' viewport widths and automated accessibility',async()=>{
     await visit(mode+'.html');await page.locator(mode==='dashboard'?'#picker-title':'#repair').waitFor()
     for(const width of [320,375,768,1280]){
       await page.setViewportSize({width,height:850})
       assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width))
     }
     await audit()
   })
 }
 await test('both layouts explain missing charges and preserve entered amounts when switching modes',async()=>{
   for(const mode of ['dashboard','guided']){
     await visit(mode+'.html')
     await page.locator('.incident-picker summary').click()
     await page.getByRole('button',{name:'Noise when braking'}).click()
     assert.equal(await page.inputValue('#repair'),'brake-pad-replacement')
     assert.equal(await page.locator('#charge-mode').isChecked(),true)
     if(mode==='guided') await click('next')
     await page.locator('#charge-guide > summary').click()
     await page.getByText('A set of brake pads for the quoted axle').waitFor()
     assert.equal(await page.locator('#partsCents').isVisible(),false)
     await page.uncheck('#charge-mode')
     await click('known-charges')
     await page.fill('#partsCents','125')
     await page.check('#charge-mode')
     if(mode==='guided') await click('next')
     else await openDecision()
     await page.check('[value="axle-scope"]')
     if(mode==='guided') await click('next')
     await page.getByText(/Education summary/).waitFor()
     assert.equal(await page.locator('#save').isVisible(),mode==='guided')
     await page.uncheck('#charge-mode')
     if(mode==='guided') await click('edit1')
     assert.equal(await page.inputValue('#partsCents'),'125')
   }
 })
 await test('parts map, keyboard selection, mobile fit and handoff to either version',async()=>{
   for(const mode of ['dashboard','guided']){
     await visit('explore.html?from='+mode)
     await page.setViewportSize({width:320,height:850})
     await page.getByRole('button',{name:'5. Battery & electrical',exact:true}).press('Enter')
     await page.getByRole('heading',{name:'Battery & electrical',exact:true}).waitFor()
     await page.locator('.service-row .repair-detail > summary').first().click()
     await page.getByText('Replacement 12-volt battery',{exact:false}).waitFor()
     assert.match(await page.locator('.price-context').first().innerText(), /456–\$493/)
     await page.getByRole('button',{name:'Overhead',exact:true}).click()
     assert.match(await page.locator('#vehicle-view').getAttribute('src'),/vehicle-top/)
     assert.equal(await page.getByRole('button',{name:'5. Battery & electrical',exact:true}).getAttribute('aria-pressed'),'true')
     await page.getByRole('button',{name:'The car vibrates',exact:true}).click()
     await page.locator('#symptom-response').getByRole('button',{name:'Steering',exact:true}).click()
     await page.getByRole('heading',{name:'Steering',exact:true}).waitFor()
     await page.getByRole('button',{name:'5. Battery & electrical',exact:true}).click()
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     await audit()
     await page.getByRole('link',{name:/Continue to/}).first().click()
     if(mode==='dashboard')await chooseDashboard('battery-replacement')
     else await page.locator('#repair').waitFor()
     assert.equal(await page.inputValue('#repair'),'battery-replacement')
     assert.equal(await page.locator('#charge-mode').isChecked(),true)
   }
 })
 await test('connected dashboard and guided review preserve an incomplete quote through Back, reload and saved summary',async()=>{
   for(const mode of ['dashboard','guided']){
     await visit('explore.html?from='+mode)
     await page.getByRole('button',{name:'Braking feels different',exact:true}).click()
     await page.getByRole('heading',{name:'Brakes',exact:true}).waitFor()
     await page.getByRole('link',{name:/Continue to/}).first().press('Enter')
     assert.equal(await page.inputValue('#repair'),'brake-pad-replacement')
     if(mode==='dashboard') assert.equal(await page.locator('#cost-progress').getAttribute('aria-current'),'step')
     await page.getByText('From Vehicle Explorer · Brakes · Braking feels different').waitFor()
     if(mode==='guided') await click('next')
     assert.match(await page.locator('#benchmark').innerText(), /335–\$394/)
     await page.fill('#quotedTotalCents','310.00')
     if (await page.locator('#known-charges').getAttribute('aria-expanded')==='false') await click('known-charges')
     await page.fill('#feeCents','0')
     if(mode==='guided') await click('next')
     else await openDecision()
     await page.check('[value="axle-scope"]')
     if(mode==='guided'){
       await click('back')
       assert.equal(await page.inputValue('#quotedTotalCents'),'310.00')
       await click('next'); await click('next')
     }
     assert.match(await page.locator('#summary').innerText(),/Unknown[\s\S]*\$0.00[\s\S]*\$310.00/)
     await page.locator('#explore-return').click()
     await page.getByRole('heading',{name:'Brakes',exact:true}).waitFor()
     await page.getByRole('link',{name:/Continue to/}).first().click()
     assert.equal(await page.inputValue('#quotedTotalCents'),'310.00')
     assert.ok(await page.locator('[value="axle-scope"]').isChecked())
     if(mode==='dashboard')await openDecision()
     if(mode==='guided') {
       assert.equal(await page.getByRole('button',{name:'Save estimate',exact:true}).count(),1)
       assert.equal(await page.locator('#save-partial').count(),0)
     }
     await click(mode==='guided'?'save':'save-partial')
     await page.locator('#section3 a[href="saved.html"]').click()
     await page.locator('#clear').waitFor()
     await page.reload()
     const record=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
     assert.deepEqual([record.systemId,record.symptomId,record.partsCents,record.laborCents,record.feeCents,record.quotedTotalCents],
       ['brakes','braking',null,null,0,31000])
     await page.getByText('Brakes · Braking feels different',{exact:true}).waitFor()
     await page.getByRole('link',{name:'Open dashboard',exact:true}).click()
     assert.equal(await page.inputValue('#quotedTotalCents'),'310')
     assert.ok(await page.locator('[value="axle-scope"]').isChecked())
     await page.locator('header nav a[href="saved.html"]').click()
     await clearSaved()
   }
 })
 await test('system without a priced repair and symptom-only route reach education without guessing a repair',async()=>{
   await visit('explore.html?system=tires')
   await page.locator('.service-row .repair-detail summary').click()
   await page.getByRole('link',{name:/Continue to estimate review/}).click()
   await chooseDashboard('tire-replacement')
   assert.equal(await page.inputValue('#repair'),'tire-replacement')
   await page.getByText('About this repair',{exact:true}).click()
   assert.match(await page.locator('#meaning').innerText(),/contact|connect/)
   assert.equal(await page.locator('.price-context').count(),0)
   await visit('explore.html?start=symptom')
   await page.getByRole('button',{name:'A warning light came on',exact:true}).click()
   await page.getByRole('link',{name:'Review a quote with this symptom'}).click()
   assert.equal(await page.inputValue('#repair'),'symptom:warning')
   await page.getByText('About this repair',{exact:true}).click()
   assert.match(await page.locator('#meaning').innerText(),/exact symbol/)
 })
 await test('sourced pricing, comparable quotes and decision notes work without line items in A and B',async()=>{
   for(const mode of ['dashboard','guided']){
     await visit(mode+'.html?mode=learn&repair=brake-pad-replacement')
     if(mode==='guided') await click('next')
     await page.locator('.vehicle-picker > summary').click()
     await page.selectOption('#vehicle-year','2020')
     await page.selectOption('#vehicle-make','Toyota')
     await page.selectOption('#vehicle-model','Camry')
     await page.fill('#quotedTotalCents','420')
     await page.getByText('$26.00 above the published range.',{exact:true}).waitFor()
     assert.equal(await page.locator('#partsCents').isVisible(),false)
     if(mode==='dashboard') {
       await page.locator('#local-zip').waitFor()
       assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
       await page.fill('#local-zip','0705')
       assert.equal(await page.locator('#local-searches').isVisible(),false)
       await page.fill('#local-zip','07055')
       await page.locator('#local-shop-search').waitFor()
     }
     await page.getByText('Compare written quotes and find alternatives',{exact:true}).click()
     const viewport=page.viewportSize()
     await page.setViewportSize({width:375,height:812})
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
     assert.ok(await page.locator('.quote-table').evaluate(el=>el.scrollWidth<=el.clientWidth))
     assert.ok(await page.getByText('Total ($)',{exact:true}).last().isVisible())
     await audit()
     await page.setViewportSize(viewport)
     await click('use-current-quote')
     await page.getByLabel('Quote 1 included work',{exact:true}).fill('Front pads, taxes included')
     await page.getByLabel('Quote 2 total',{exact:true}).fill('360')
     await page.getByLabel('Quote 2 included work',{exact:true}).fill('Front pads, fees extra')
     await page.check('#same-scope')
     assert.match(await page.locator('#quote-result').innerText(),/scope notes differ/)
     await page.getByLabel('Quote 2 included work',{exact:true}).fill('Front pads, taxes included')
     assert.match(await page.locator('#quote-result').innerText(),/confirm comparable/)
     await page.check('#same-scope')
     await page.getByText(/Quote 2 is the lowest comparable entered total by/).waitFor()
     await page.fill('#local-zip','07055')
     const mapLink = new URL(await page.locator('#local-shop-search').getAttribute('href'))
     assert.match(mapLink.searchParams.get('query'),/Brake pad replacement 2020 Toyota Camry near 07055/)
     await page.getByText('Questions to investigate before approving',{exact:true}).click()
     await page.getByLabel('Unexplained fees',{exact:true}).check()
     await page.getByText(/Which charges cover diagnosis/).first().waitFor()
     if(mode==='guided') await click('next')
     else await openDecision()
     await page.check('[value="labor-basis"]')
     if(mode==='guided') await click('next')
     await click(mode==='guided'?'save':'save-partial')
     await visit('saved.html')
     await page.getByText('2020 Toyota Camry',{exact:true}).waitFor()
     await page.getByText('Quote 2 is the lowest comparable entered total.',{exact:true}).waitFor()
     await clearSaved()
     await page.evaluate(()=>sessionStorage.clear())
   }
 })
 await test('dashboard groups explorer matches, searches all services and retains the quote when browsing',async()=>{
   await page.evaluate(()=>sessionStorage.clear())
   await visit('dashboard.html?mode=learn&system=brakes&repair=brake-pad-replacement')
   await click('browse-repairs')
   await page.locator('#picker-title').waitFor()
   assert.equal(await page.inputValue('#repair-category'),'Brakes')
   assert.match(await page.locator(row('brake-pad-replacement')).innerText(),/335–\$394/)
   assert.equal(await page.locator(row('battery-replacement')).count(),0)
   await page.fill('#repair-search','battery')
   assert.equal(await page.locator(row('brake-pad-replacement')).count(),0)
   await page.locator(row('battery-replacement')).press('Enter')
   await page.locator('#heading1').waitFor()
   assert.equal(await page.locator('#cost-progress').getAttribute('aria-current'),'step')
   await page.fill('#quotedTotalCents','520')
   await page.getByText('$27.00 above the published range.',{exact:true}).waitFor()
   await click('browse-repairs')
   await page.locator(row('battery-replacement')).click()
   assert.equal(await page.inputValue('#quotedTotalCents'),'520')
   assert.equal(await page.locator('#decision-tools').getAttribute('open'),null)
   await audit()
 })
 await test('Saved Estimate carries context into ZIP links and calculates savings only after scope confirmation',async()=>{
   await visit('saved.html')
   const record={schemaVersion:3,reviewMode:'learn',systemId:'brakes',symptomId:'',repairId:'brake-pad-replacement',
     partsCents:null,laborCents:null,feeCents:null,quotedTotalCents:42000,questionIds:['labor-basis'],
     decision:{vehicle:{year:'2020',make:'Toyota',model:'Camry'},
       quotes:Array.from({length:2},()=>({total:'',scope:'',parts:'',warranty:''})),confirmed:false,flags:[]}}
   await page.evaluate(([k,r])=>localStorage.setItem(k,JSON.stringify(r)),[key,record])
   await page.reload()
   await page.locator('#local-context').getByText(/2020 Toyota Camry.*Brake pad replacement.*420.00/).waitFor()
   await page.locator('#local-zip').fill('0710x')
   assert.equal(await page.locator('#local-searches').isVisible(),false)
   assert.equal(await page.locator('#local-zip').getAttribute('aria-invalid'),'true')
   await page.locator('#local-zip').fill('07103')
   for (const id of ['local-shop-search','local-independent-search']) {
     const url=new URL(await page.locator('#'+id).getAttribute('href'))
     assert.equal(url.hostname,'www.google.com')
     assert.match(url.searchParams.get('query'),/Brake pad replacement 2020 Toyota Camry near 07103/)
   }
   await page.getByRole('link',{name:'AAA local estimator',exact:true}).waitFor()
   await page.getByText('Compare local quotes',{exact:true}).click()
   await page.fill('#local-quote-1','350')
   await page.fill('#local-quote-2','450')
   assert.match(await page.locator('#local-result-1').innerText(),/Within the national reference range.*Confirm/)
   await page.check('#local-match-1')
   await page.check('#local-match-2')
   assert.match(await page.locator('#local-result-1').innerText(),/Potential savings: \$70.00/)
   assert.match(await page.locator('#local-result-2').innerText(),/\$56.00 above.*\$30.00 more/)
   await page.setViewportSize({width:320,height:800})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   await audit()
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),record)
   const reconciled={...record,partsCents:30000,laborCents:11000,feeCents:1000}
   await page.evaluate(([k,r])=>localStorage.setItem(k,JSON.stringify(r)),[key,reconciled])
   await page.reload()
   await page.getByText('Charges match the quoted total.',{exact:true}).waitFor()
   assert.equal(await page.getByText('Ask for a written breakdown to reconcile charges.',{exact:true}).count(),0)
   await clearSaved()
   assert.equal(await page.locator('#local-comparison').count(),0)
 })
 await test('Clear saved estimate asks first, cancels safely and confirms by keyboard',async()=>{
   await page.evaluate(([k,r])=>localStorage.setItem(k,JSON.stringify(r)),[key,fixture])
   await visit('saved.html')
   await page.locator('#clear').focus();await page.keyboard.press('Enter')
   await page.locator('#clear-confirm').getByText('Clear the saved estimate from this browser?').waitFor()
   assert.equal(await page.locator('#cancel-clear').evaluate(el=>el===document.activeElement),true)
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),fixture)
   await audit()
   await page.keyboard.press('Enter')
   assert.equal(await page.locator('#clear-confirm').count(),0)
   assert.equal(await page.locator('#clear').evaluate(el=>el===document.activeElement),true)
   await page.keyboard.press('Enter');await page.keyboard.press('Escape')
   assert.equal(await page.locator('#clear').evaluate(el=>el===document.activeElement),true)
   await page.reload()
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),fixture)
   assert.ok((await page.locator('#app').innerText()).includes('Cabin air filter replacement'))
   await page.locator('#clear').focus();await page.keyboard.press('Enter')
   await page.keyboard.press('Shift+Tab');await page.keyboard.press('Enter')
   await page.getByText('No saved estimate yet').waitFor()
   assert.equal(await page.locator('#saved-status').innerText(),'Saved estimate cleared.')
   await page.reload()
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
   await page.getByText('No saved estimate yet').waitFor()
 })
 await test('pasted ZIP values are checked in full on Dashboard and Saved Estimate',async()=>{
   const paste=async value=>{await page.locator('#local-zip').fill('');await page.locator('#local-zip').focus();await page.keyboard.insertText(value)}
   const record={schemaVersion:2,reviewMode:'learn',systemId:'brakes',symptomId:'',repairId:'brake-pad-replacement',
     partsCents:null,laborCents:null,feeCents:null,quotedTotalCents:42000,questionIds:['labor-basis']}
   for(const file of ['dashboard.html?mode=learn&repair=brake-pad-replacement','saved.html']){
     if(file==='saved.html')await page.evaluate(([k,r])=>localStorage.setItem(k,JSON.stringify(r)),[key,record])
     else await page.evaluate(k=>localStorage.removeItem(k),key)
     await visit(file);await page.locator('#local-zip').waitFor()
     for(const bad of ['071031','07103-1234','071031234']){
       await paste(bad)
       assert.equal(await page.inputValue('#local-zip'),bad)
       assert.equal(await page.locator('#local-searches').isVisible(),false,bad)
       assert.equal(await page.locator('#local-zip').getAttribute('aria-invalid'),'true')
       assert.equal(await page.locator('#local-zip-help').innerText(),'Enter exactly five digits.')
     }
     await paste('07103')
     assert.equal(await page.locator('#local-zip').getAttribute('aria-invalid'),'false')
     const url=new URL(await page.locator('#local-shop-search').getAttribute('href'))
     assert.match(url.searchParams.get('query'),/Brake pad replacement.*near 07103$/)
     const stored=await page.evaluate(k=>localStorage.getItem(k),key)
     assert.ok(!String(stored).includes('07103'))
   }
   await page.evaluate(k=>localStorage.removeItem(k),key)
 })
 await test('corrupt data, obsolete schema and blocked storage recovery',async()=>{
   for(const raw of ['{','{"schemaVersion":8}']){
     await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,raw]);await visit('saved.html')
     await page.getByText('Saved demo unavailable').waitFor();await clearSaved()
     await page.getByText('No saved estimate yet').waitFor();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null)
   }
   await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('Disabled')}})})
   await visit('saved.html');await page.getByText('Saved demo unavailable').waitFor();await clearSaved()
   assert.match(await page.locator('#saved-status').innerText(),/failed/)
 })
 await test('keyboard Retry after a failed catalog load keeps focus on Dashboard and Saved estimate',async()=>{
   const focused=()=>page.evaluate(()=>document.activeElement?.id || document.activeElement?.tagName)
   for(const [file,heading] of [['dashboard.html','picker-title'],['saved.html','H2'],['guided.html','heading0']]){
     await page.route('**/data/repairs.json',r=>r.abort())
     await visit(file);await page.locator('#retry').waitFor()
     await tabTo('#retry');await page.keyboard.press('Enter')
     await page.getByText('Repair information still could not load. Check your connection, then retry.').waitFor()
     assert.equal(await page.locator('[role="alert"]').count(),1)
     assert.equal(await focused(),'retry')
     await page.unroute('**/data/repairs.json')
     await page.keyboard.press('Enter')
     await page.waitForFunction(()=>!document.querySelector('#retry'))
     assert.equal(await focused(),heading,file)
   }
   await visit('dashboard.html');await page.locator('#picker-title').waitFor()
   assert.equal(await focused(),'BODY')
 })
 await test('catalog recovery and second repair',async()=>{
   await page.route('**/data/repairs.json',r=>r.abort())
   await visit('dashboard.html');await page.locator('#retry').waitFor()
   await page.unroute('**/data/repairs.json');await click('retry')
   await chooseDashboard('wiper-blade-replacement')
   await page.getByText('About this repair',{exact:true}).click()
   assert.match(await page.locator('#meaning').innerText(),/windshield/)
   await openDecision()
   await page.locator('[value="coverage"]').waitFor()
 })
 assert.deepEqual(failures,[])
}finally{await browser.close()}
