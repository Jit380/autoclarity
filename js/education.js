const ftc = 'https://consumer.ftc.gov/articles/0211-auto-repair-basics'

export function repairOptions(catalog) {
  return '<option value="">Choose a repair</option>' + catalog.repairs.map(
    repair => `<option value="${repair.id}">${repair.label}</option>`
  ).join('')
}

export function costGuide(repair) {
  if (!repair) return '<p>Choose a repair to see what the shop might itemize.</p>'
  return `<h3>What can make up the quote</h3>
    <ul class="cost-guide">
      <li><strong>Parts</strong> · ${repair.parts}</li>
      <li><strong>Labor</strong> · ${repair.labor}</li>
      <li><strong>Other charges</strong> · Ask whether diagnosis, taxes, fees or related work are included or listed separately.</li>
    </ul>
    <p>Ask for the repair scope and a written breakdown before comparing quotes.</p>
    <div class="source-links"><a href="${repair.costSource}">Repair cost reference</a>
    <a href="${ftc}">FTC guidance on written estimates</a></div>`
}

export function renderExplorer(root, catalog, lookup) {
  const returnMode = lookup.get('from') === 'dashboard' ? 'dashboard' : 'guided'
  const markers = catalog.repairs.map((repair, index) => {
    const [x, y] = repair.position
    return `<button type="button" class="part-marker" aria-label="${index + 1}. ${repair.part}" aria-pressed="false"
      style="--x:${x}%;--y:${y}%" data-part="${repair.id}">${index + 1}</button>`
  }).join('')
  root.innerHTML = `<div class="workspace explorer">
    <section class="panel">
      <h2>Car parts map</h2>
      <p>Pick a marker or part name. Locations are illustrative and vary by vehicle.</p>
      <div class="car-map"><img src="assets/car-map.svg" width="640" height="340" alt="Side-view car diagram facing right">${markers}</div>
      <label for="part-select">Choose a part</label><select id="part-select">${repairOptions(catalog)}</select>
    </section>
    <section class="panel" id="part-details" aria-labelledby="part-title">
      <h2 id="part-title">Choose a part</h2><p>See what it does and what a related repair quote may include.</p>
    </section>
  </div>`
  const picker = root.querySelector('#part-select')
  const details = root.querySelector('#part-details')
  const buttons = [...root.querySelectorAll('[data-part]')]
  const reset = details.innerHTML
  const status = document.createElement('p')
  status.className = 'part-status'
  status.setAttribute('role','status')
  picker.after(status)

  function show(id) {
    const repair = catalog.repairs.find(candidate => candidate.id === id)
    picker.value = repair?.id || ''
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.part === repair?.id)))
    status.textContent = repair ? `${repair.part} selected. Details updated below.` : ''
    details.innerHTML = repair ? `<h2 id="part-title">${repair.part}</h2><p>${repair.meaning}</p>
      <p><strong>Example repair</strong> · ${repair.label}</p>
      <a href="${repair.source}">Read the educational source</a>
      ${costGuide(repair)}
      <div class="actions"><a class="button" href="${returnMode}.html?mode=learn&amp;repair=${repair.id}">Continue to ${returnMode === 'guided' ? 'guided review' : 'dashboard'}</a></div>` : reset
  }

  picker.addEventListener('change', () => show(picker.value))
  buttons.forEach(button => button.addEventListener('click', () => show(button.dataset.part)))
}
