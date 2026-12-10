import {mountLocalComparison} from './local-comparison.js'
import {mountRepairPicker} from './repair-picker.js'
import {mountPricing, decisionHtml, hasDecision, benchmarkSummary} from './pricing.js'
import {addSystemRepairs, journeyLink, readDraft, saveDraft} from './journey.js'
import { renderExplorer } from './explorer.js'
import {costGuide, repairOptions} from './education.js'
import {fields, labels, key, money, total, parseAmount, validRecord} from './domain.js'

const root = document.querySelector('#app')
const mode = root.dataset.mode
const guided = mode === 'guided'
const $ = id => document.getElementById(id)
const titles = ['Understand the repair','Compare repair costs','Prepare your questions','Review your summary']
let catalog
let vehicle
let context
let draftIdentity
let pricing
let showKnownCharges = false
let step = 0
const lookup = new URLSearchParams(location.search)
const item = id => catalog.repairs.find(repair => repair.id === id)
const list = rows => '<dl>' + rows.map(([name,value]) => '<dt>'+name+'</dt><dd>'+value+'</dd>').join('') + '</dl>'
const reference = '<details class="reference"><summary>Demo quote · $164</summary><h3>Cabin air filter replacement</h3>'+list(labels.map((label,i)=>[label,['$48','$108','$8','$164'][i]]))+'<p>The $8 fee is a fictional amount for this exercise.</p></details>'
const button = (id,text,secondary=false) => '<button type="button" id="'+id+'" class="'+(secondary?'secondary':'')+'">'+text+'</button>'
const repair = () => item($('repair').value)
const learning = () => $('charge-mode').checked
function current() {
  const decision = pricing?.get()
  const hasNotes = hasDecision(decision)
  const connected = learning() || context.system || context.symptom || hasNotes
  return {
    schemaVersion:hasNotes ? 3 : connected ? 2 : 1,
    ...(hasNotes ? {decision} : {}),
    ...(connected ? {reviewMode: learning() ? 'learn' : 'itemized', systemId: context.system?.id || '', symptomId: context.symptom?.id || ''} : {}),
    repairId:$('repair').value,
    ...Object.fromEntries(fields.map(field => [field,parseAmount($(field).value)])),
    questionIds:[...$('choices').querySelectorAll('input:checked')].map(el=>el.value)
  }
}

function remember(force=false) {
  const record = current()
  if (!force && !draftIdentity && !record.decision) return
  const identity = draftIdentity || 'standalone'
  const values = { mode, step, repairId:record.repairId, learning:learning(),
    decision:record.decision, showKnownCharges, questionIds:record.questionIds, amounts:fields.map(field => $(field).value) }
  saveDraft(identity,values)
}

function journeyContext(record) {
  const system = vehicle.systems.find(item => item.id === record.systemId)
  const symptom = vehicle.scenarios.find(item => item.id === record.symptomId)
  return [system?.title, symptom?.title].filter(Boolean).join(' · ')
}
function reconcile(r) {
  if (fields.some(f=>r[f]===null)) return r.reviewMode === 'learn'
    ? 'Ask for a written breakdown to reconcile charges.'
    : 'Enter all four amounts to compare your figures. Leave an unknown amount blank and use $0 only for a confirmed zero charge.'
  const difference = total(r)-r.quotedTotalCents
  if (!difference) return 'Charges match the quoted total.'
  return money(Math.abs(difference))+' '+(difference<0?'below':'above')+' the quote. Check for a missing charge or entry error.'
}
function summary(r) {
  const rep=item(r.repairId)
  const ready=fields.slice(0,3).every(f=>r[f]!==null)
  const incomplete = r.reviewMode === 'learn'
  const value = amount => amount === null ? 'Unknown' : money(amount)
  const origin = journeyContext(r)
  return '<h3>'+(rep?.label || 'Choose a repair')+'</h3>'+ (origin ? '<p class="muted">'+origin+'</p>' : '') +
    '<p>'+(rep?.meaning || 'Your explanation will appear here.')+'</p>'+
    (incomplete ? '<p><strong>Education summary</strong> · An unknown charge stays blank. Enter $0 only when the mechanic confirms there is no charge.</p>' : '') +
    list([...fields.map((f,i)=>[labels[i],value(r[f])]),...(!incomplete ? [['Entered total',ready?money(total(r)):'Unknown']] : [])])+
    benchmarkSummary(rep,r.quotedTotalCents)+decisionHtml(r.decision)+
    '<p class="note">'+reconcile(r)+'</p><h3>Questions for the mechanic</h3>'+
    (r.questionIds.length?'<ul>'+r.questionIds.map(id=>'<li>'+catalog.questions[id]+'</li>').join('')+'</ul>':'<p>Choose at least one question.</p>')

}
function update() {
  pricing?.refresh(repair(),parseAmount($('quotedTotalCents').value))
  const r=current()
  $('summary').innerHTML=summary(r)
  $('difference').textContent=reconcile(r)
  $('notice').textContent=''
  root.classList.toggle('education-mode',learning())
  $('charge-inputs').hidden=!showKnownCharges
  $('difference').hidden=!showKnownCharges
  $('known-charges').setAttribute('aria-expanded',String(showKnownCharges))
  $('known-charges').textContent=showKnownCharges?'Hide itemized calculator':'Advanced · Itemized calculator'
  $('charge-guide').hidden=!learning()
  $('charge-guide').querySelector('div').innerHTML=costGuide(repair(),false)
  $('save-controls').hidden=!guided && learning()
  const params = {from:mode, system:context.system?.id || vehicle.systems.find(system=>system.repairs.includes(r.repairId))?.id,
    symptom:context.symptom?.id, view:lookup.get('view')==='top'?'top':null}
  $('explore-return').href=journeyLink('explore',params).replaceAll('&amp;','&')
  const alternate = $('alternate-review')
  alternate.hidden=!r.repairId
  alternate.href=journeyLink(guided?'dashboard':'guided',{
    mode:learning()?'learn':null, draft:draftIdentity?null:'standalone', repair:draftIdentity ? (lookup.get('repair') || (context.symptom?'symptom:'+context.symptom.id:r.repairId)) : r.repairId,
    system:context.system?.id, symptom:context.symptom?.id, view:params.view
  }).replaceAll('&amp;','&')
  remember()
}
function chooseRepair(checked=[]) {
  const rep=repair()
  $('meaning').innerHTML=rep?'<p>'+rep.meaning+'</p><a href="'+rep.source+'">Read the educational source</a>':'<p>Select the wording that matches the demo quote.</p>'
  $('choices').innerHTML=rep?rep.questions.map(id=>'<label class="choice"><input type="checkbox" aria-describedby="questions-error" value="'+id+'">'+catalog.questions[id]+'</label>').join(''):'Choose a repair to see questions.'
  $('choices').querySelectorAll('input').forEach(input=>{input.checked=checked.includes(input.value)})
  update()
}
function move(index,focus=true) {
  step=index
  titles.forEach((title,i)=>{$('section'+i).hidden=guided && i!==index})
  if (guided) {
    $('progress').textContent='Step '+(index+1)+' of 4 · '+titles[index]
    $('bar').style.width=(index+1)*25+'%'
    $('back').hidden=index===0
    $('next').hidden=index===3
    $('preview').hidden=index===3
  }
  if (!guided && index>=2) $('decision-tools').open=true
  if (!guided && index===0 && focus) { showCatalog(true); return }
  if (focus) $('heading'+index).focus()
  remember()
}
function error(id, message) {
  $(id+'-error').textContent=message
  const el=$(id)
  el?.setAttribute('aria-invalid',String(Boolean(message)))
}
function validate(index, allowPartial=false) {
  if (index===1 && allowPartial && !showKnownCharges) $('charge-mode').checked=true
  const r=current()
  let target
  if (index===0) {
    error('repair',repair()?'':'Choose a supported repair.')
    if (!repair()) target=$('repair')
  }
  if (index===1 && !learning()) {
    showKnownCharges=true
    update()
    fields.forEach(f=>{
      error(f,r[f]===null?'Enter 0 to 9,999,999.99 with up to two decimal places.':'')
      if (r[f]===null && !target) target=$(f)
    })
    if (!target && total(r)!==r.quotedTotalCents) {
      error('quotedTotalCents',reconcile(r))
      target=$('quotedTotalCents')
    }
  }
  if (index===1 && learning()) {
    for (const field of showKnownCharges ? fields : ['quotedTotalCents']) {
      const invalid = $(field).value.trim() && r[field] === null
      error(field,invalid ? 'Enter a valid amount or leave it blank.' : '')
      if (invalid && !target) target=$(field)
    }
  }
  if (index===2) {
    error('questions',r.questionIds.length?'':'Choose at least one question.')
    if (!r.questionIds.length) target=$('choices').querySelector('input') || $('heading2')
  }
  if (target) {
    move(index,false)
    if (!guided && index===0) showCatalog(true)
    else target.focus()
    return false
  }
  return true
}
let picker
function showCatalog(focus=false) {
  $('catalog-view').hidden=false
  $('compare-view').hidden=true
  $('repair-progress').setAttribute('aria-current','step')
  $('cost-progress').removeAttribute('aria-current')
  picker.show($('repair').value,focus)
}
function showComparison(focus=false) {
  $('catalog-view').hidden=true
  $('compare-view').hidden=false
  $('repair-progress').removeAttribute('aria-current')
  $('cost-progress').setAttribute('aria-current','step')
  $('heading1').textContent=repair()?.label || 'Compare costs'
  if(focus) $('heading1').focus()
}
function workspace() {
  const amountField = (field,i) => '<div><label for="'+field+'">'+labels[i]+' ($)</label><input id="'+field+'" type="text" inputmode="decimal" autocomplete="off" aria-describedby="'+field+'-error"><span class="error" id="'+field+'-error"></span></div>'
  const content=[
    '<label for="repair">Repair on the quote</label><select id="repair" aria-describedby="repair-error">'+repairOptions(catalog)+'</select><span id="repair-error" class="error"></span><div id="meaning"></div><details class="incident-picker"><summary>Start with a symptom or service clue</summary><p>A symptom can have several causes.</p><div id="clues">'+catalog.repairs.filter(r=>r.clue).map(r=>'<button type="button" class="secondary" data-repair="'+r.id+'">'+r.clue+'</button>').join('')+'</div></details>',
    '<div id="pricing"></div><details id="charge-guide" hidden><summary>What this quote may include</summary><div></div></details><p><button type="button" class="secondary" id="known-charges" aria-controls="charge-inputs"></button></p><div class="amounts"><div id="charge-inputs" class="amounts">'+fields.slice(0,3).map(amountField).join('')+'</div>'+amountField(fields[3],3)+'</div><p class="note" id="difference" aria-live="polite"></p>',
    '<p>Choose questions for your mechanic.</p><div id="choices"></div><p><a href="https://consumer.ftc.gov/articles/0211-auto-repair-basics">FTC guidance on questions to ask</a></p><p class="error" id="questions-error"></p>',
    '<div id="summary"></div><div class="actions">'+[0,1,2].map((i)=>button('edit'+i,'Edit '+['repair','charges','questions'][i],true)).join('')+'</div><div id="save-controls"><p>Saving replaces the review stored on this browser.</p>'+button('save',guided?'Save estimate':'Save demo estimate')+'</div>'+
    (guided?'':button('save-partial','Save quote summary'))+'<p id="notice" role="status"></p><a href="saved.html">Open saved estimate</a>'
  ]
  const sections=content.map((html,i)=>'<section class="panel" id="section'+i+'"><h2 tabindex="-1" id="heading'+i+'">'+titles[i]+'</h2>'+html+'</section>')
  const controls='<div class="actions">'+button('back','Back',true)+button('next','Next')+button('preview','View summary',true)+'</div>'
  root.innerHTML=guided?'<div class="guided">'+reference+'<p id="progress" class="steps" role="status"></p><div class="stepbar"><i id="bar"></i></div>'+sections.join('')+controls+'</div>':`<nav class="review-progress" aria-label="Estimate progress">
    <a href="explore.html" id="progress-vehicle">Vehicle</a><span id="repair-progress">Repair</span><span id="cost-progress">Compare Costs</span>
   </nav><section id="catalog-view"></section>
   <div id="compare-view"><button type="button" class="catalog-back" id="browse-repairs">‹ Change repair</button>
      ${sections[1]}<details class="dashboard-disclosure"><summary>About this repair</summary>${sections[0]}</details>
      <details class="dashboard-disclosure" id="decision-tools"><summary>Questions and save</summary>${sections[2]}${sections[3]}</details>
      ${reference}</div>`
  root.insertAdjacentHTML('afterbegin',`<nav class="source-links" aria-label="Review navigation">
    <a id="explore-return" href="explore.html">Back to vehicle explorer</a>
    <a id="alternate-review" href="${guided?'dashboard':'guided'}.html">${guided?'Switch to dashboard':'Switch to guided review'}</a>
    <a href="saved.html">View saved summary</a>
  </nav><label class="choice mode-switch"><input id="charge-mode" type="checkbox"> Review without an itemized breakdown</label>`)
  if(!guided) {
    const navigation=root.querySelector('nav[aria-label="Review navigation"]')
    $('compare-view').append(navigation)
    $('section1').append(root.querySelector('.mode-switch'))
    const filter=$('repair')
    filter.hidden=true
    filter.labels[0].hidden=true
    $('catalog-view').append($('section0').querySelector('.incident-picker'))
    $('section0').querySelector('h2').hidden=true
  }
  const incoming = item(lookup.get('repair'))?.id || (context.symptom ? 'symptom:'+context.symptom.id : '')
  draftIdentity = incoming || context.system || context.symptom
    ? [incoming,context.system?.id,context.symptom?.id].join('|') : ''
  let draft = readDraft(draftIdentity || 'standalone')
  if (!draft && lookup.get('draft')==='standalone') draft=readDraft('standalone')
  if (lookup.get('resume')==='1') {
    const savedRecord = readSaved()
    if (savedRecord?.repairId === incoming && savedRecord.schemaVersion >= 2) {
      draft = {repairId:incoming, decision:savedRecord.decision, learning:savedRecord.reviewMode==='learn',
        amounts:fields.map(field=>savedRecord[field]===null?'':String(savedRecord[field]/100)),
        showKnownCharges:fields.slice(0,3).some(field=>savedRecord[field]!==null),questionIds:savedRecord.questionIds}
    }
  }
  const quoted=$('quotedTotalCents').parentElement
  pricing=mountPricing($('pricing'),quoted,update,!guided)
  pricing.restore(draft?.decision)
  showKnownCharges=draft?.showKnownCharges===true
  $('known-charges').onclick=()=>{showKnownCharges=!showKnownCharges;update()}
  $('charge-mode').checked=draft ? draft.learning === true : lookup.get('mode')==='learn'
  if (draft?.amounts?.length===fields.length) fields.forEach((field,i)=>{$(field).value=draft.amounts[i]})
  if (context.system || context.symptom) {
    const heading = document.createElement('p')
    heading.className = 'note'
    heading.textContent = 'From Vehicle Explorer · ' + [context.system?.title,context.symptom?.title].filter(Boolean).join(' · ')
    if(guided) root.prepend(heading)
    else { heading.className='diagram-note'; $('compare-view').insertBefore(heading,$('section1')) }
  }
  $('charge-mode').addEventListener('change',update)
  $('alternate-review').addEventListener('click',()=>remember(true))
  const initial = item(draft?.repairId || incoming)
  if (initial) $('repair').value=initial.id
  $('clues').addEventListener('click',event=>{
    const id=event.target.closest('button')?.dataset.repair
    if (!id) return
    $('repair').value=id
    $('charge-mode').checked=true
    $('repair').dispatchEvent(new Event('change'))
    if(guided) $('repair').focus()
    else showComparison(true)
  })
  $('repair').addEventListener('change',()=>{error('repair','');error('questions','');chooseRepair()})
  fields.forEach(f=>$(f).addEventListener('input',()=>{error(f,'');error('quotedTotalCents','');update()}))
  $('choices').addEventListener('change',()=>{error('questions','');update()})
  if(guided){
    $('next').onclick=()=>{if(validate(step,true)){update();move(step+1)}}
    $('back').onclick=()=>move(step-1)
    $('preview').onclick=()=>move(3)
  }
  for(let i=0;i<3;i++) $('edit'+i).onclick=()=>move(i)
  function saveEstimate() {
    update()
    for(let i=0;i<3;i++) if(!validate(i)) return
    const record=current()
    if (!validRecord(record,catalog)) return
    try {localStorage.setItem(key,JSON.stringify(record));$('notice').textContent='Demo estimate saved on this browser.'}
    catch {$('notice').textContent='Saving is unavailable. Your summary is still visible here.'}
  }
  $('save').onclick=saveEstimate
  if(!guided) $('save-partial').onclick=()=>{
    $('charge-mode').checked=true
    saveEstimate()
  }
  chooseRepair(Array.isArray(draft?.questionIds) ? draft.questionIds : [])
  if(!guided){
    const catalogMain=document.createElement('div')
    $('catalog-view').prepend(catalogMain)
    picker=mountRepairPicker(catalogMain,catalog,vehicle.systems,context,id=>{
      if($('repair').value!==id){
        $('repair').value=id
        $('repair').dispatchEvent(new Event('change'))
      }
      showComparison(true)
    })
    $('browse-repairs').onclick=()=>showCatalog(true)
    $('progress-vehicle').href=$('explore-return').href
    if(initial) showComparison()
    else showCatalog()
  }
  move(guided && draft?.mode===mode && Number.isInteger(draft.step) && draft.step>=0 && draft.step<=3 ? draft.step : 0,false)
}
function readSaved() {
  try {
    const record=JSON.parse(localStorage.getItem(key))
    return validRecord(record,catalog) ? record : null
  } catch {
    return null
  }
}

function saved(message='') {
  let record,problem
  try {
    const raw=localStorage.getItem(key)
    if(raw!==null){
      record=JSON.parse(raw)
      if(!validRecord(record,catalog))throw new Error()
    }
  } catch {problem='The saved demo could not be read. Clear it to start again.'}
  const hasRecord=record && !problem
  const resume = hasRecord && record.schemaVersion>=2
    ? {resume:'1',repair:record.repairId,system:record.systemId,symptom:record.symptomId,mode:record.reviewMode} : {}
  root.innerHTML='<section class="panel prose"><p role="status" id="saved-status">'+message+'</p>'+
    (problem?'<h2>Saved demo unavailable</h2><p>'+problem+'</p>':hasRecord?'<h2 class="visually-hidden">Estimate summary</h2>'+summary(record):'<h2>No saved estimate yet</h2><p>Save an estimate from the review to find it here after refreshing.</p>')+
    '<div class="actions"><a class="button" href="'+journeyLink('dashboard',resume)+'">Open dashboard</a><a class="secondary" href="'+journeyLink('guided',resume)+'">Open guided review</a>'+
    (hasRecord?'<a href="'+journeyLink('explore',{system:record.systemId,symptom:record.symptomId})+'">Back to vehicle explorer</a>':'')+
    (hasRecord||problem?button('clear','Clear saved estimate',true):'')+'</div></section>'+
    (hasRecord?'<section class="panel prose" id="local-comparison"></section>':'')
  if(hasRecord) mountLocalComparison($('local-comparison'),record,item(record.repairId))
  if($('clear'))$('clear').onclick=confirmClear
}
function confirmClear() {
  const clear=$('clear')
  const box=document.createElement('div')
  box.id='clear-confirm'
  box.setAttribute('role','group')
  box.setAttribute('aria-labelledby','clear-question')
  box.innerHTML='<p id="clear-question"><strong>Clear the saved estimate from this browser?</strong> This cannot be undone.</p>'+
    '<div class="actions">'+button('confirm-clear','Yes, clear it')+button('cancel-clear','Keep estimate',true)+'</div>'
  clear.hidden=true
  clear.closest('.actions').after(box)
  const close=()=>{box.remove();clear.hidden=false;clear.focus()}
  $('cancel-clear').onclick=close
  box.addEventListener('keydown',event=>{if(event.key==='Escape')close()})
  $('confirm-clear').onclick=()=>{
    try {localStorage.removeItem(key);saved('Saved estimate cleared.');root.querySelector('a').focus()}
    catch {close();$('saved-status').textContent='Browser storage is unavailable. Clearing failed.'}
  }
  $('cancel-clear').focus()
}
function focusRecovered() {
  const visible = el => el && !el.hidden && el.getBoundingClientRect().width > 1
  const target = [...root.querySelectorAll('#picker-title, h2')].find(visible) || document.querySelector('main h1')
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex','-1')
  target.focus()
}
let loading = false
async function start(retried=false){
  if (loading) return
  loading = true
  try {
    const [repairsResponse,vehicleResponse]=await Promise.all([fetch('data/repairs.json'),fetch('data/systems.json')])
    if(!repairsResponse.ok || !vehicleResponse.ok)throw new Error()
    catalog=await repairsResponse.json()
    vehicle=await vehicleResponse.json()
    addSystemRepairs(catalog,vehicle)
    context={
      system:vehicle.systems.find(system=>system.id===lookup.get('system')),
      symptom:vehicle.scenarios.find(scenario=>scenario.id===lookup.get('symptom'))
    }
    if(mode==='saved') saved()
    else if(mode==='explore') renderExplorer(root,catalog,vehicle,lookup)
    else workspace()
    if(retried) focusRecovered()
  } catch {
    root.innerHTML='<p role="alert">'+(retried?'Repair information still could not load. Check your connection, then retry.':'Repair information could not load.')+'</p>'+button('retry','Retry')
    $('retry').onclick=()=>start(true)
    if(retried) $('retry').focus()
  } finally {loading = false}
}
document.querySelector('nav a[href="'+mode+'.html"]')?.setAttribute('aria-current','page')
start()
