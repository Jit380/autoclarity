const ftc = 'https://consumer.ftc.gov/articles/0211-auto-repair-basics'

export function repairOptions(catalog) {
  return '<option value="">Choose a repair</option>' + catalog.repairs.map(
    repair => `<option value="${repair.id}">${repair.label}</option>`
  ).join('')
}

export function costGuide(repair,showPrice=true) {
  if (!repair) return '<p>Choose a repair to see what the shop might itemize.</p>'
  return `<h3>What can make up the quote</h3>
    <ul class="cost-guide">
      <li><strong>Parts</strong> · ${repair.parts}</li>
      <li><strong>Labor</strong> · ${repair.labor}</li>
      <li><strong>Other charges</strong> · Check whether diagnosis, taxes, fees or related work are separate.</li>
    </ul>
    ${showPrice ? priceContext(repair) : ''}
    <div class="source-links"><a href="${repair.costSource}">Repair cost reference</a>
    <a href="${ftc}">FTC guidance on written estimates</a></div>`
}

export function priceContext(repair) {
  if (!repair.price) return ''
  const {range, publisher, updated, checked} = repair.price
  return `<div class="price-context">
    <strong>$${range[0].toLocaleString('en-US')}–$${range[1].toLocaleString('en-US')}</strong>
    <span>Published U.S. range · ${repair.label}</span>
    <p>This national benchmark is one published reference. Vehicle, location and repair scope can shift the range. Taxes, fees and related work are excluded.</p>
    <details><summary>Source and limits</summary>
    <p><a href="${repair.costSource}">${publisher}</a> · updated ${updated} · checked ${checked}. Year, make, model, ZIP and shop affect pricing. The range is educational.</p>
    <p>${repair.price.scope || ''}</p></details>
  </div>`
}
