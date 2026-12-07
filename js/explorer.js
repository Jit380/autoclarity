import {costGuide} from './education.js'

export async function renderExplorer(root, catalog, lookup) {
  const response = await fetch('data/systems.json')
  if (!response.ok) throw new Error('System catalog unavailable')
  const {systems, scenarios} = await response.json()
  const returnMode = lookup.get('from') === 'dashboard' ? 'dashboard' : 'guided'
  const scenarioMode = lookup.get('start') === 'symptom'
  let viewpoint = 'side'
  let selected = catalogueEntry(lookup.get('system')) || systems[0]

  function catalogueEntry(id) {
    return systems.find(system => system.id === id)
  }

  root.innerHTML = `
    <div class="explore-layout">
      <section class="vehicle-console" aria-label="Vehicle diagram">
        <div class="console-head">
          <h2>Vehicle systems</h2>
          <div class="switcher" aria-label="Diagram viewpoint">
            <button type="button" data-view="side" aria-pressed="true">Side</button>
            <button type="button" data-view="top" aria-pressed="false">Overhead</button>
          </div>
        </div>
        <div class="vehicle-stage">
          <img id="vehicle-view" src="assets/vehicle-side.svg" width="920" height="460" alt="Side schematic of a car facing right">
          ${systems.map((system, i) => `<button type="button" class="part-marker"
            data-system="${system.id}" aria-label="${i+1}. ${system.title}" aria-pressed="false">${i+1}</button>`).join('')}
        </div>
        <div class="system-key" aria-label="Choose a system">
          ${systems.map((system, i) => `<button type="button" data-system="${system.id}" aria-pressed="false"><span>${String(i+1).padStart(2,'0')}</span> ${system.title}</button>`).join('')}
        </div>
        <p class="diagram-note">Schematic component locations vary by vehicle.</p>
      </section>
      <aside class="system-details" id="part-details" aria-labelledby="part-title"></aside>
    </div>
    <p class="visually-hidden" id="system-status" role="status"></p>
    <section class="symptom-section" id="symptom-guide">
      <h2>What did you notice?</h2>
      <p>Pick a clue to see which systems a shop might check and what information to share. Several issues can cause the same symptom.</p>
      <div class="symptom-grid">${scenarios.map(scenario => `<button type="button" data-scenario="${scenario.id}" aria-pressed="false">${scenario.title}</button>`).join('')}</div>
      <div class="symptom-response" id="symptom-response" aria-live="polite"></div>
    </section>`

  const symptomGuide = root.querySelector('#symptom-guide')
  if (scenarioMode) root.prepend(symptomGuide)
  else root.querySelector('.vehicle-console').append(symptomGuide)

  const picture = root.querySelector('#vehicle-view')
  const details = root.querySelector('#part-details')
  const status = root.querySelector('#system-status')
  const markers = [...root.querySelectorAll('.part-marker')]
  const controls = [...root.querySelectorAll('[data-system]')]
  const scenarioControls = [...root.querySelectorAll('[data-scenario]')]

  function drawView() {
    picture.src = `assets/vehicle-${viewpoint}.svg`
    picture.alt = `${viewpoint === 'side' ? 'Side' : 'Overhead'} schematic of a car facing right`
    root.querySelectorAll('[data-view]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.view === viewpoint)))
    markers.forEach((button, index) => {
      const [x, y] = systems[index].positions[viewpoint]
      button.style.setProperty('--x', x + '%')
      button.style.setProperty('--y', y + '%')
    })
  }

  function showSystem(system) {
    selected = system
    const index = systems.indexOf(system)
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.system === system.id)))
    status.textContent = `${system.title} details updated.`
    const examples = system.repairs.map(id => catalog.repairs.find(repair => repair.id === id)).filter(Boolean)
    details.innerHTML = `
      <span class="system-number">System ${String(index+1).padStart(2,'0')} / ${systems.length}</span>
      <h2 id="part-title" tabindex="-1">${system.title}</h2>
      <p class="system-purpose">${system.purpose}</p>
      <h3>What you might notice</h3><p>${system.clues}</p>
      <h3>${system.service}</h3><p>${system.work}</p>
      <blockquote><strong>Ask the mechanic</strong><br>${system.ask}</blockquote>
      <a class="source-link" href="${system.source}">Read the system reference</a>
      ${examples.length ? examples.map(repair => `<details class="repair-detail"${repair.price ? ' open' : ''}>
        <summary>${repair.label} · cost and quote details</summary>${costGuide(repair)}
        <a class="button" href="${returnMode}.html?mode=learn&amp;repair=${repair.id}">Continue to ${returnMode === 'guided' ? 'guided review' : 'dashboard'}</a>
      </details>`).join('') : '<p class="diagram-note">Ask which parts, labor and any diagnostic charges the quote covers.</p>'}`
  }

  function showScenario(scenario) {
    scenarioControls.forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario.id)))
    root.querySelector('#symptom-response').innerHTML = `<p>${scenario.prepare}</p>
      <div class="scenario-systems">${scenario.systems.map(id => `<button type="button" data-related="${id}">${catalogueEntry(id).title}</button>`).join('')}</div>`
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.view) {
      viewpoint = button.dataset.view
      drawView()
    } else if (button.dataset.system) {
      showSystem(catalogueEntry(button.dataset.system))
      if (matchMedia('(max-width: 800px)').matches) details.querySelector('h2').focus()
    } else if (button.dataset.scenario) {
      showScenario(scenarios.find(scenario => scenario.id === button.dataset.scenario))
    } else if (button.dataset.related) {
      showSystem(catalogueEntry(button.dataset.related))
      details.querySelector('h2').focus()
    }
  })

  drawView()
  showSystem(selected)
  if (scenarioMode && location.hash) symptomGuide.scrollIntoView()
}
