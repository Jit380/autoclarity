import {mountLocalDiscovery} from './local-comparison.js'
import {parseAmount,money} from './domain.js'
import {compareRange, comparableLow, models, years} from './price-logic.js'
import {priceContext} from './education.js'
const ftc = 'https://consumer.ftc.gov/articles/0211-auto-repair-basics'

const concerns = [
  ['fees','Unexplained fees','Which charges cover diagnosis, disposal, supplies or taxes, and are they included in the written total?'],
  ['evidence','No inspection evidence shared','What did the inspection or test show, and can you explain why it supports this repair?'],
  ['terms','Parts or warranty unclear','Which parts will you use, and what parts and labor warranty will I get in writing?'],
  ['approval','Added work or approval unclear','What amount did I authorize, and how will you contact me before doing additional work?'],
  ['pressure','Asked to approve before receiving an explanation','Can I have the written scope and your reason for recommending this work before I authorize it?']
]

export function hasDecision(data) {
  return !!data && (Object.values(data.vehicle).some(Boolean) || data.quotes.some(q=>Object.values(q).some(Boolean)) || data.flags.length>0)
}

function scopesDiffer([first, second]) {
  const normalize = scope => scope?.trim().replace(/\s+/g, ' ').toLowerCase()
  const left = normalize(first?.scope)
  const right = normalize(second?.scope)
  return Boolean(left && right && left !== right)
}

function resultText(comparison) {
  return comparison.position==='within'?'Within the published range.'
    : `${money(comparison.difference)} ${comparison.position} the published range.`
}

export function benchmarkSummary(repair,cents) {
  const comparison=compareRange(cents,repair?.price?.range)
  return comparison ? '<p><strong>Price reference</strong> · '+resultText(comparison)+'</p>' : ''
}

export function decisionHtml(data) {
  if (!data) return ''
  const el=document.createElement('div')
  const lines=[ [data.vehicle?.year,data.vehicle?.make,data.vehicle?.model].filter(Boolean).join(' ') ]
  for(const [i,q] of (data.quotes||[]).entries()){
    if(q.total!=='' || q.scope) lines.push(`Quote ${i+1} · ${parseAmount(q.total)===null?'Total unknown':money(parseAmount(q.total))} · ${q.scope||'Scope unknown'} · ${q.parts||'Parts type unknown'} · ${q.warranty||'Warranty unknown'}`)
  }
  const quotes=(data.quotes||[]).map(q=>({...q,total:parseAmount(q.total)}))
  const differentScope=scopesDiffer(quotes)
  const comparable=comparableLow(quotes,data.confirmed && !differentScope)
  if (differentScope) lines.push('The written scope notes differ. Confirm the work and charges before comparing.')
  else if (comparable===-1) lines.push('Comparable quotes tied.')
  else if(comparable!==null) lines.push(`Quote ${comparable+1} is the lowest comparable entered total.`)
  const prompts=concerns.filter(([id])=>data.flags?.includes(id)).map(([,label,ask])=>label+' · '+ask)
  for(const line of [...lines,...prompts].filter(Boolean)){
    const p=document.createElement('p')
    p.textContent=line
    el.append(p)
  }
  return el.childElementCount ? '<h3>Decision notes</h3>'+el.innerHTML : ''
}

export function mountPricing(host, quoted, onChange, prominentDiscovery) {
  const find=selector=>host.querySelector(selector)
  const choices=items=>items.map(value=>`<option>${value}</option>`).join('')
  const quoteRow=i=>`<tr role="row"><th scope="row" role="rowheader">Quote ${i}</th>
    <td role="cell"><span class="quote-field-label" aria-hidden="true">Total ($)</span><input aria-label="Quote ${i} total" data-field="total" inputmode="decimal" maxlength="10"></td>
    <td role="cell"><span class="quote-field-label" aria-hidden="true">Included work</span><input aria-label="Quote ${i} included work" data-field="scope" maxlength="100" placeholder="Axle, units, work included"></td>
    <td role="cell"><span class="quote-field-label" aria-hidden="true">Parts type</span><select aria-label="Quote ${i} parts type" data-field="parts"><option value="">Unknown</option>${choices(['OEM','Aftermarket','Remanufactured','Service only','Mixed'])}</select></td>
    <td role="cell"><span class="quote-field-label" aria-hidden="true">Warranty</span><input aria-label="Quote ${i} warranty" data-field="warranty" maxlength="60" placeholder="Parts and labor terms"></td></tr>`

  host.innerHTML=`
    <div id="benchmark"></div><div class="quote-entry"></div>
    <div id="quote-position" class="quote-position" aria-live="polite"></div>
    <details class="vehicle-picker"><summary>Vehicle details <span class="diagram-note">optional</span></summary>
    <div class="vehicle-inputs"><div><label for="vehicle-year">Year</label><select id="vehicle-year"><option value="">Any year</option>${choices(years)}</select></div>
      <div><label for="vehicle-make">Make</label><select id="vehicle-make"><option value="">Any make</option>${choices(Object.keys(models))}</select></div>
      <div><label for="vehicle-model">Model</label><select id="vehicle-model"><option value="">Choose a make</option></select></div></div>
    <p class="diagram-note">On-page ranges are national. <a href="https://repairpal.com/estimator">Look up vehicle and ZIP pricing</a>.</p></details>
    ${prominentDiscovery ? '<section class="local-discovery"><h3>Find nearby repair shops</h3><div id="pricing-discovery"></div></section>' : ''}
    <details class="market-options">
      <summary>Compare written quotes and find alternatives</summary>
      <p>Match the work, quantities, taxes and fees before comparing totals.</p>
      <button type="button" class="secondary" id="use-current-quote">Copy entered total to Quote 1</button>
      <div class="quote-table" tabindex="0" role="region" aria-label="Competing quote inputs"><table role="table">
        <thead role="rowgroup"><tr role="row"><th role="columnheader">Quote</th><th role="columnheader">Total ($)</th><th role="columnheader">Included work</th><th role="columnheader">Parts type</th><th role="columnheader">Warranty</th></tr></thead>
        <tbody role="rowgroup">${quoteRow(1)}${quoteRow(2)}</tbody></table></div>
      <label class="choice"><input type="checkbox" id="same-scope"> I checked that both quotes cover the same work, quantities, taxes and fees</label>
      <p id="quote-result" class="note" aria-live="polite"></p>
      <details class="option-disclosure"><summary>Explore repair and parts options</summary><dl class="option-list">
        <dt>Independent shop or dealership</dt><dd>Ask both for the same written scope, labor, vehicle experience and warranty terms.</dd>
        <dt>OEM or aftermarket</dt><dd>Ask which brand and specification fit your vehicle. Compare written warranties as well as cost.</dd>
        <dt>Remanufactured parts</dt><dd>Ask when a professionally supported remanufactured part fits the job and whether warranty covers installation labor.</dd>
        <dt>Repair or replacement</dt><dd>Ask which options the technician supports, why, and what each option covers. Get a second opinion on unclear work.</dd>
      </dl></details>
      ${prominentDiscovery ? '' : '<div class="local-discovery" id="pricing-discovery"></div>'}
    </details>
    <details class="market-options">
      <summary>Questions to investigate before approving</summary>
      <p>Use these prompts to investigate the quote. Choose the questions you want to ask in Prepare your questions.</p>
      ${concerns.map(([id,label,ask])=>`<div class="concern"><label class="choice"><input type="checkbox" data-flag="${id}"> ${label}</label><p hidden>${ask}</p></div>`).join('')}
      <a href="${ftc}">FTC Auto Repair Basics</a>
    </details>`
  find('.quote-entry').append(quoted)
  const updateDiscovery = mountLocalDiscovery(find('#pricing-discovery'))
  const fields=()=>[...host.querySelectorAll('tbody tr')].map(row=>Object.fromEntries(
    [...row.querySelectorAll('[data-field]')].map(input=>[input.dataset.field,input.value])))
  const lookupValue=id=>find('#'+id).value
  const get=()=>({
    vehicle:{year:lookupValue('vehicle-year'),make:lookupValue('vehicle-make'),model:lookupValue('vehicle-model')},
    quotes:fields(),confirmed:find('#same-scope').checked,
    flags:[...host.querySelectorAll('[data-flag]:checked')].map(input=>input.dataset.flag)
  })

  function changeModels(model='') {
    const list=models[lookupValue('vehicle-make')]||[]
    const select=find('#vehicle-model')
    select.innerHTML='<option value="">Any model</option>'+choices(list.length ? [...list.filter(x=>x!=='Other / not listed'),'Other / not listed'] : [])
    select.value=list.includes(model)||model==='Other / not listed'&&list.length?model:''
  }
  function restore(data) {
    if (!data) return
    find('#vehicle-year').value=data.vehicle?.year||''
    find('#vehicle-make').value=data.vehicle?.make||''
    changeModels(data.vehicle?.model)
    host.querySelectorAll('tbody tr').forEach((row,i)=>row.querySelectorAll('[data-field]').forEach(input=>{
      const value=data.quotes?.[i]?.[input.dataset.field]
      input.value=typeof value==='string'?value:''
    }))
    find('#same-scope').checked=data.confirmed===true
    host.querySelectorAll('[data-flag]').forEach(input=>{input.checked=data.flags?.includes(input.dataset.flag)===true})
    renderOptions()
  }
  function renderOptions() {
    const data=get()
    const quotes=data.quotes.map(q=>({...q,total:parseAmount(q.total)}))
    const invalid=data.quotes.some((q,i)=>q.total.trim() && quotes[i].total===null)
    const differentScope=scopesDiffer(quotes)
    const lowest=comparableLow(quotes,data.confirmed && !differentScope)
    find('#quote-result').textContent=invalid?'Enter valid totals with up to two decimal places.'
      :differentScope?'The written scope notes differ. Confirm that the work and charges match before comparing totals.'
      :lowest===-1?'The two comparable totals are equal. Check parts and warranty.'
      :lowest!==null?`Quote ${lowest+1} is the lowest comparable entered total by ${money(quotes[1-lowest].total-quotes[lowest].total)}. Review parts and warranty before choosing.`
      :'Enter both totals and scopes, then confirm comparable work and charges to see the lower quote.'
    host.querySelectorAll('[data-flag]').forEach(input=>{input.closest('.concern').querySelector('p').hidden=!input.checked})

  }

  let lastRepair=null
  function refresh(repair,cents) {
    const vehicle = get().vehicle
    updateDiscovery(repair,[vehicle.year,vehicle.make,vehicle.model]
      .filter(value=>value && !value.startsWith('Other')).join(' '))
    if (lastRepair!==repair) {
      if (lastRepair) find('#same-scope').checked=false
      lastRepair=repair
      find('#benchmark').innerHTML=repair?.price
        ? priceContext(repair)
        : '<p class="note">'+(repair?'A verified numeric range is unavailable for this scope. Compare written quotes and use a vehicle-specific estimator.':'Choose a repair to see its price reference.')+'</p>'
    }
    const range=repair?.price?.range
    const comparison=compareRange(cents,range)
    const benchmark=find('#quote-position')
    benchmark.dataset.position=comparison?.position || ''
    if (!range){benchmark.textContent='';return}
    const [low,high]=range.map(x=>x*100)
    const domainLow=Math.min(Math.max(0,low-(high-low)),cents??low)
    const domainHigh=Math.max(high+(high-low),cents??high)
    const percent=n=>4+92*(n-domainLow)/(domainHigh-domainLow)
    const result=comparison ? resultText(comparison) : 'Enter the mechanic’s total to place it on the spectrum.'
    const detail=comparison?.position==='above'
      ? 'Ask about extra work, parts, labor or fees.'
      :comparison?.position==='below'
        ? 'Check for missing work, different parts or later charges.'
        : 'Compare quotes with the same work and charges.'
    const mark=cents===null?'':`<i class="quote-marker" style="--marker:${percent(cents)}%"></i>`
    benchmark.innerHTML=`<div class="spectrum" aria-hidden="true"><span style="--start:${percent(low)}%;--end:${percent(high)}%"></span>${mark}</div>
      <div class="spectrum-labels"><span>Below range</span><span>Published band</span><span>Above range</span></div>
      <p>${cents===null?'':'<span>Your quote ' + money(cents) + ' · </span>'}<strong>${result}</strong> ${detail}</p>`
    renderOptions()
  }

  host.addEventListener('input',event=>{
    if(event.target.closest('.quote-entry')) return
    if (event.target.matches('[data-field]')) find('#same-scope').checked=false
    renderOptions()
    onChange()
  })
  host.addEventListener('change',event=>{
    if(event.target.closest('.quote-entry')) return
    if(event.target.id==='vehicle-make') changeModels()
    if(event.target.closest('.vehicle-inputs')) find('#same-scope').checked=false
    renderOptions()
    onChange()
  })
  find('#use-current-quote').onclick=()=>{
    if(parseAmount(find('.quote-entry input').value)===null) {
      find('#quote-result').textContent='Enter the mechanic’s total above before copying.'
      return
    }
    find('#same-scope').checked=false
    find('tbody [data-field="total"]').value=find('.quote-entry input').value
    renderOptions()
    onChange()
  }
  return {get,restore,refresh}
}
