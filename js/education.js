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
      <li><strong>Other charges</strong> · Ask whether diagnosis, taxes, fees or related work are included or listed separately.</li>
    </ul>
    ${showPrice ? priceContext(repair) : ''}
    <p>Ask for the repair scope and a written breakdown before comparing quotes.</p>
    <div class="source-links"><a href="${repair.costSource}">Repair cost reference</a>
    <a href="${ftc}">FTC guidance on written estimates</a></div>`
}

export function priceContext(repair) {
  if (!repair.price) return ''
  const {range, publisher, updated, checked} = repair.price
  return `<div class="price-context">
    <strong>$${range[0]}–$${range[1]}</strong>
    <span>Published U.S. range · ${repair.label}</span>
    <p><a href="${repair.costSource}">${publisher}</a> updated ${updated}. Checked ${checked}. Actual prices vary by year, make, model, ZIP and shop. Taxes, fees and related work are excluded. For education only.</p>
  </div>`
}
