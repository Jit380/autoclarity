import { renderExplorer } from './explorer.js'
import {costGuide, repairOptions} from './education.js'
import {fields, labels, key, money, total, parseAmount, validRecord} from './domain.js'

const root = document.querySelector('#app')
const mode = root.dataset.mode
const guided = mode === 'guided'
const $ = id => document.getElementById(id)
const titles = ['Understand the repair','Review the charges','Prepare your questions','Review your summary']
let catalog
let step = 0
const lookup = new URLSearchParams(location.search)
const item = id => catalog.repairs.find(repair => repair.id === id)
const list = rows => '<dl>' + rows.map(([name,value]) => '<dt>'+name+'</dt><dd>'+value+'</dd>').join('') + '</dl>'
const reference = '<aside class="reference"><small>Fictional reference quote · Shop A</small><h2>Cabin air filter replacement</h2>'+list(labels.map((label,i)=>[label,['$48','$108','$8','$164'][i]]))+'<p>The $8 fee is a fictional amount for this exercise.</p></aside>'
const button = (id,text,secondary=false) => '<button type="button" id="'+id+'" class="'+(secondary?'secondary':'')+'">'+text+'</button>'
const repair = () => item($('repair').value)
const learning = () => $('charge-mode').checked
function current() {
  return {schemaVersion:1, repairId:$('repair').value, ...Object.fromEntries(fields.map(f=>[f,parseAmount($(f).value)])),
    questionIds:[...$('choices').querySelectorAll('input:checked')].map(el=>el.value)}
}
function reconcile(r) {
  if ($('charge-mode')?.checked) return 'Comparison is paused. Ask the shop for an itemized quote, then switch back to compare amounts.'
  if (fields.some(f=>r[f]===null)) return 'Enter all four amounts to compare your figures.'
  const difference = total(r)-r.quotedTotalCents
  if (!difference) return 'Charges match the quoted total.'
  return money(Math.abs(difference))+' '+(difference<0?'below':'above')+' the quote. Check for a missing charge or entry error.'
}
function summary(r) {
  const rep=item(r.repairId)
  const ready=fields.slice(0,3).every(f=>r[f]!==null)
  const incomplete = $('charge-mode')?.checked
  return '<h3>'+(rep?.label || 'Choose a repair')+'</h3><p>'+(rep?.meaning || 'Your explanation will appear here.')+'</p>'+
    (incomplete?'<p>Education summary. Comparison and saving become available once you have a complete quote.</p>':list([...fields.map((f,i)=>[labels[i],r[f]===null?'—':money(r[f])]),['Entered total',ready?money(total(r)):'—']]))+
    '<p class="note">'+(incomplete?'Ask the shop to explain the parts, labor and any separate charges.':reconcile(r))+'</p><h3>Questions for the mechanic</h3>'+
    (r.questionIds.length?'<ul>'+r.questionIds.map(id=>'<li>'+catalog.questions[id]+'</li>').join('')+'</ul>':'<p>Choose at least one question.</p>')
}
function update() {
  const r=current()
  $('summary').innerHTML=summary(r)
  $('difference').textContent=reconcile(r)
  $('notice').textContent=''
  root.classList.toggle('education-mode',learning())
  $('charge-inputs').hidden=learning()
  $('charge-guide').hidden=!learning()
  $('charge-guide').innerHTML=costGuide(repair())
  $('save-controls').hidden=learning()
}
function chooseRepair() {
  const rep=repair()
  $('meaning').innerHTML=rep?'<p>'+rep.meaning+'</p><a href="'+rep.source+'">Read the educational source</a>':'<p>Select the wording that matches the demo quote.</p>'
  $('choices').innerHTML=rep?rep.questions.map(id=>'<label class="choice"><input type="checkbox" aria-describedby="questions-error" value="'+id+'">'+catalog.questions[id]+'</label>').join(''):'Choose a repair to see relevant questions.'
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
  if (focus) $('heading'+index).focus()
}
function error(id, message) {
  $(id+'-error').textContent=message
  const el=$(id)
  el?.setAttribute('aria-invalid',String(Boolean(message)))
}
function validate(index) {
  const r=current()
  let target
  if (index===0) {
    error('repair',repair()?'':'Choose a supported repair.')
    if (!repair()) target=$('repair')
  }
  if (index===1 && !learning()) {
    fields.forEach(f=>{
      error(f,r[f]===null?'Enter 0 to 9,999,999.99 with up to two decimal places.':'')
      if (r[f]===null && !target) target=$(f)
    })
    if (!target && total(r)!==r.quotedTotalCents) {
      error('quotedTotalCents',reconcile(r))
      target=$('quotedTotalCents')
    }
  }
  if (index===2) {
    error('questions',r.questionIds.length?'':'Choose at least one question.')
    if (!r.questionIds.length) target=$('choices').querySelector('input') || $('heading2')
  }
  if (target) {
    move(index,false)
    target.focus()
    return false
  }
  return true
}
function workspace() {
  const content=[
    '<label for="repair">Repair on the quote</label><select id="repair" aria-describedby="repair-error">'+repairOptions(catalog)+'</select><span id="repair-error" class="error"></span><div id="meaning"></div><details class="incident-picker"><summary>Start with a symptom or service clue</summary><p>Choose an example to learn about a related part. A symptom can have several causes.</p><div id="clues">'+catalog.repairs.map(r=>'<button type="button" class="secondary" data-repair="'+r.id+'">'+r.clue+'</button>').join('')+'</div></details><p><a href="explore.html?from='+mode+'">Explore parts on the car diagram</a></p>',
    '<div id="charge-guide" hidden></div><div id="charge-inputs"><div class="amounts">'+fields.map((f,i)=>'<div><label for="'+f+'">'+labels[i]+' ($)</label><input id="'+f+'" type="text" inputmode="decimal" autocomplete="off" aria-describedby="'+f+'-error"><span class="error" id="'+f+'-error"></span></div>').join('')+'</div><p class="note" id="difference" aria-live="polite"></p></div>',
    '<p>Pick what you want to clarify before authorizing work.</p><div id="choices"></div><p><a href="https://consumer.ftc.gov/articles/0211-auto-repair-basics">FTC guidance on questions to ask</a></p><p class="error" id="questions-error"></p>',
    '<div id="summary"></div><div class="actions">'+[0,1,2].map((i)=>button('edit'+i,'Edit '+['repair','charges','questions'][i],true)).join('')+'</div><div id="save-controls"><p>Save replaces the fictional estimate on this browser.</p>'+button('save','Save demo estimate')+'<p id="notice" role="status"></p><a href="saved.html">Open saved estimate</a></div>'
  ]
  const sections=content.map((html,i)=>'<section class="panel" id="section'+i+'"><h2 tabindex="-1" id="heading'+i+'">'+titles[i]+'</h2>'+html+'</section>')
  const controls='<div class="actions">'+button('back','Back',true)+button('next','Next')+button('preview','View summary',true)+'</div>'
  root.innerHTML=guided?'<div class="guided">'+reference+'<p id="progress" class="steps" role="status"></p><div class="stepbar"><i id="bar"></i></div>'+sections.join('')+controls+'</div>':'<div class="workspace"><div>'+sections.slice(0,3).join('')+'</div><div>'+reference+sections[3]+'</div></div>'
  root.insertAdjacentHTML('afterbegin','<label class="choice mode-switch"><input id="charge-mode" type="checkbox"> I only know the repair name or symptom</label>')
  $('charge-mode').checked=lookup.get('mode')==='learn'
  $('charge-mode').addEventListener('change',update)
  const initial = item(lookup.get('repair'))
  if (initial) $('repair').value=initial.id
  $('clues').addEventListener('click',event=>{
    const id=event.target.closest('button')?.dataset.repair
    if (!id) return
    $('repair').value=id
    $('charge-mode').checked=true
    $('repair').dispatchEvent(new Event('change'))
    $('repair').focus()
  })
  $('repair').addEventListener('change',()=>{error('repair','');error('questions','');chooseRepair()})
  fields.forEach(f=>$(f).addEventListener('input',()=>{error(f,'');error('quotedTotalCents','');update()}))
  $('choices').addEventListener('change',()=>{error('questions','');update()})
  if(guided){
    $('next').onclick=()=>{if(validate(step))move(step+1)}
    $('back').onclick=()=>move(step-1)
    $('preview').onclick=()=>move(3)
  }
  for(let i=0;i<3;i++) $('edit'+i).onclick=()=>move(i)
  $('save').onclick=()=>{
    for(let i=0;i<3;i++) if(!validate(i)) return
    const record=current()
    if (!validRecord(record,catalog)) return
    try {localStorage.setItem(key,JSON.stringify(record));$('notice').textContent='Demo estimate saved on this browser.'}
    catch {$('notice').textContent='Saving is unavailable. Your summary is still visible here.'}
  }
  chooseRepair()
  move(0,false)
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
  root.innerHTML='<section class="panel prose"><p role="status" id="saved-status">'+message+'</p>'+
    (problem?'<h2>Saved demo unavailable</h2><p>'+problem+'</p>':hasRecord?summary(record):'<h2>No saved estimate yet</h2><p>Review a fictional quote and choose Save demo estimate to find it here after refreshing.</p>')+
    '<div class="actions"><a class="button" href="dashboard.html">Open dashboard</a><a class="secondary" href="guided.html">Open guided review</a>'+
    (hasRecord||problem?button('clear','Clear saved estimate',true):'')+'</div></section>'
  if($('clear'))$('clear').onclick=()=>{
    try {localStorage.removeItem(key);saved('Saved estimate cleared.');root.querySelector('a').focus()}
    catch {$('saved-status').textContent='Browser storage is unavailable. Clearing failed.'}
  }
}
async function start(){
  try {
    const response=await fetch('data/repairs.json')
    if(!response.ok)throw new Error()
    catalog=await response.json()
    if(mode==='saved') saved()
    else if(mode==='explore') await renderExplorer(root,catalog,lookup)
    else workspace()
  } catch {root.innerHTML='<p role="alert">Repair information could not load.</p>'+button('retry','Retry');$('retry').onclick=start}
}
document.querySelector('nav a[href="'+mode+'.html"]')?.setAttribute('aria-current','page')
start()
