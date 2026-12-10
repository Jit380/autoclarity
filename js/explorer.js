import {journeyLink} from './journey.js'
import {costGuide} from './education.js'

export function renderExplorer(root, catalog, {systems, scenarios}, lookup) {
  const returnMode = lookup.get('from') === 'guided' ? 'guided' : 'dashboard'
  const scenarioMode = lookup.get('start') === 'symptom'
  let viewpoint = lookup.get('view') === 'top' ? 'top' : 'side'
  let activeScenario = scenarios.find(scenario => scenario.id === lookup.get('symptom'))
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
        <p class="diagram-note">Use the system list for larger touch targets. Schematic component locations vary by vehicle.</p>
      </section>
      <aside class="system-details" id="part-details" aria-labelledby="part-title"></aside>
    </div>
    <p class="visually-hidden" id="system-status" role="status"></p>
    <section class="symptom-section" id="symptom-guide">
      <h2>What did you notice?</h2>
      <p>Choose a symptom to explore possible systems. A symptom can have several causes.</p>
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

  function retainSelection() {
    const url = new URL(location.href)
    url.searchParams.set('system', selected.id)
    url.searchParams.set('view', viewpoint)
    if (activeScenario) url.searchParams.set('symptom', activeScenario.id)
    history.replaceState(history.state, '', url)
  }

  function handoff(repairId) {
    const selectedContext = {mode:'learn', repair:repairId, system:selected.id, symptom:activeScenario?.id, view:viewpoint}
    const primaryLabel = returnMode === 'dashboard' ? 'Continue to estimate review' : 'Continue to guided review'
    const other = returnMode === 'dashboard' ? 'guided' : 'dashboard'
    return `<div class="actions"><a class="button" href="${journeyLink(returnMode,selectedContext)}">${primaryLabel}</a>
      <a href="${journeyLink(other,selectedContext)}">${other === 'guided' ? 'Use guided steps' : 'Use dashboard'}</a></div>`
  }

  function showSystem(system) {
    selected = system
    const index = systems.indexOf(system)
    controls.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.system === system.id)))
    status.textContent = `${system.title} details updated.`
    const examples = system.repairs.map(id => catalog.repairs.find(repair => repair.id === id)).filter(Boolean)
    details.innerHTML = `
      <h2 id="part-title" tabindex="-1">${system.title}</h2>
      <p class="system-purpose">${system.purpose}</p>
      <details class="repair-detail system-context">
        <summary>What to notice and ask</summary>
        <p>${system.clues}</p>
        <h3>${system.service}</h3><p>${system.work}</p>
        <p><strong>Ask</strong> · ${system.ask}</p>
        <a class="source-link" href="${system.source}">System source</a>
      </details>
      <h3 class="related-title">Related services</h3>
      ${examples.length ? examples.map((repair,i) => `<div class="service-row">
        <details class="repair-detail">
          <summary><span>${repair.label}</span>${repair.price ? `<strong class="service-price">$${repair.price.range[0].toLocaleString('en-US')}–$${repair.price.range[1].toLocaleString('en-US')}</strong>` : ''}</summary>
          ${costGuide(repair)}
          ${i ? handoff(repair.id) : ''}
        </details>
        ${i===0 ? handoff(repair.id) : ''}
      </div>`).join('') : handoff('system:'+system.id)}
      ${examples.some(repair=>repair.price) ? '<p class="diagram-note">Published U.S. ranges. Vehicle, location and fees can change the total.</p>' : ''}`
    retainSelection()
  }

  function showScenario(scenario, restoredSystem) {
    activeScenario = scenario
    scenarioControls.forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario.id)))
    root.querySelector('#symptom-response').innerHTML = `<p>${scenario.prepare}</p>
      <div class="scenario-systems">${scenario.systems.map(id => `<button type="button" data-related="${id}">${catalogueEntry(id).title}</button>`).join('')}</div>
      <div class="actions"><a href="${journeyLink(returnMode,{mode:'learn',symptom:scenario.id})}">Review a quote with this symptom</a></div>`
    showSystem(restoredSystem || catalogueEntry(scenario.systems[0]) || selected)
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.view) {
      viewpoint = button.dataset.view
      drawView()
      retainSelection()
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
  if (activeScenario) showScenario(activeScenario, catalogueEntry(lookup.get('system')))
  else showSystem(selected)
  if (scenarioMode && location.hash) symptomGuide.scrollIntoView()
}
