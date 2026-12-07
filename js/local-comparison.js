import {money,parseAmount} from './domain.js'
import {compareRange} from './price-logic.js'
import {priceContext} from './education.js'

const mapSearch = query => 'https://www.google.com/maps/search/?' + new URLSearchParams({api:'1',query})

export function mountLocalDiscovery(host) {
  const find = id => host.querySelector('#'+id)
  host.innerHTML = `
    <label for="local-zip">Five-digit ZIP code</label>
    <input id="local-zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" aria-describedby="local-zip-help" placeholder="e.g. 07103">
    <p id="local-zip-help" class="diagram-note" role="status">ZIP is used for map searches and stays out of your saved estimate.</p>
    <div class="source-links" id="local-searches" hidden>
      <a id="local-shop-search">Find nearby shops for this repair</a>
      <a id="local-independent-search">Look for independent mechanics</a>
    </div>
    <p class="source-links"><a href="https://repairpal.com/estimator">RepairPal local estimator</a><a href="https://www.aaa.com/autorepair/estimate">AAA local estimator</a></p>
    <p class="diagram-note">Enter vehicle and ZIP on the estimator site. Ask shops for a written quote.</p>`
  let repair, vehicleName
  const zip = find('local-zip')
  function refresh() {
    const value = zip.value.trim()
    const valid = /^\d{5}$/.test(value)
    find('local-searches').hidden = !valid
    zip.setAttribute('aria-invalid',String(value!==''&&!valid))
    find('local-zip-help').textContent = value && !valid
      ? 'Enter exactly five digits.'
      : 'ZIP is used for map searches and stays out of your saved estimate.'
    if (valid) {
      const context = [repair?.label,vehicleName,'near',value].filter(Boolean).join(' ')
      find('local-shop-search').href = mapSearch('auto repair '+context)
      find('local-independent-search').href = mapSearch('independent mechanic '+context)
    }
  }
  zip.addEventListener('input',refresh)
  return (nextRepair,nextVehicle) => {
    repair=nextRepair
    vehicleName=nextVehicle
    if(zip.value) refresh()
  }
}

export function mountLocalComparison(host, record, repair) {
  const vehicle = record.decision?.vehicle
  const vehicleName = [vehicle?.year,vehicle?.make,vehicle?.model]
    .filter(value=>value && !value.startsWith('Other')).join(' ')
  const original = record.quotedTotalCents
  const row = index => `<div class="local-quote">
    <label for="local-quote-${index}">Local quote ${index} ($)</label>
    <input id="local-quote-${index}" inputmode="decimal" maxlength="10" autocomplete="off" aria-describedby="local-result-${index}">
    <label class="choice"><input type="checkbox" id="local-match-${index}"> Same work, parts, quantities, taxes and fees as the saved quote</label>
    <p id="local-result-${index}" class="diagram-note" aria-live="polite"></p>
  </div>`
  host.innerHTML = `<h2>Find shops and compare quotes</h2>
    <p id="local-context"></p>
    <div class="local-discovery"></div>
    <details class="market-options">
      <summary>Compare local quotes</summary>
      ${repair.price ? priceContext(repair) : '<p class="diagram-note">A verified national range is unavailable for this repair.</p>'}
      <p class="diagram-note">Enter actual shop totals. Savings are relative to your saved quote for comparable work.</p>
      ${row(1)}${row(2)}
    </details>`
  const find = id => host.querySelector('#'+id)
  find('local-context').textContent = [
    vehicleName, repair.label, original===null ? 'Saved total unknown' : 'Saved total '+money(original)
  ].filter(Boolean).join(' · ')
  mountLocalDiscovery(host.querySelector('.local-discovery'))(repair,vehicleName)
  for (const k of [1,2]) {
    const amount = find('local-quote-'+k)
    const match = find('local-match-'+k)
    const result = find('local-result-'+k)
    function compare() {
      const cents = parseAmount(amount.value)
      const invalid = amount.value.trim() && cents===null
      amount.setAttribute('aria-invalid',String(Boolean(invalid)))
      if (cents===null) {
        result.textContent = invalid ? 'Enter a valid total with up to two decimal places.' : ''
        return
      }
      const ref = compareRange(cents,repair.price?.range)
      const benchmark = ref?.position==='within' ? 'Within the national reference range.'
        : ref ? money(ref.difference)+' '+ref.position+' the national reference range.' : ''
      let savings = 'A saved total is needed to calculate savings.'
      if (original!==null) {
        const delta = original-cents
        savings = !match.checked ? 'Confirm matching scope to compare savings with your saved quote.'
          : delta>0 ? 'Potential savings: '+money(delta)+' versus your saved quote.'
          : delta<0 ? money(-delta)+' more than your saved quote.' : 'Same total as your saved quote.'
      }
      result.textContent = [benchmark,savings].filter(Boolean).join(' ')
    }
    amount.addEventListener('input',compare)
    match.addEventListener('change',compare)
  }
}
