const draftKey = 'autoclarity.connectedDraft.v1'

export function addSystemRepairs(catalog, {systems, scenarios}) {
  const examples = systems.filter(system => !system.repairs.length).map(system => {
    const prompt = 'system-question:' + system.id
    catalog.questions[prompt] = system.ask
    return {
      id: 'system:' + system.id,
      label: system.service,
      meaning: system.purpose + ' ' + system.work,
      source: system.source,
      costSource: system.source,
      parts: 'Any replacement parts or materials the shop identifies after inspection',
      labor: 'Inspection, diagnostic time or the specific work listed on your quote',
      questions: [prompt, 'evidence', 'labor-basis', 'approval-limit', 'diagnostic-charge']
    }
  })
  const symptomExamples = scenarios.map(scenario => ({
    id:'symptom:' + scenario.id,
    label:'Inspection · ' + scenario.title,
    meaning:scenario.prepare + ' Ask the shop which check it recommends before discussing a specific repair.',
    source:'https://consumer.ftc.gov/articles/0211-auto-repair-basics',
    costSource:'https://consumer.ftc.gov/articles/0211-auto-repair-basics',
    parts:'Ask whether a part has been identified and whether it is included',
    labor:'Inspection or diagnostic time, and any specific work listed on your quote',
    questions:['evidence','labor-basis','approval-limit','diagnostic-charge']
  }))
  catalog.repairs.push(...examples,...symptomExamples)
}

export function journeyLink(page, values) {
  const params = new URLSearchParams()
  for (const [key,value] of Object.entries(values)) if (value) params.set(key,value)
  return page + '.html' + (params.size ? '?' + params.toString().replaceAll('&','&amp;') : '')
}

export function readDraft(identity) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey))
    return draft?.identity === identity ? draft : null
  } catch {
    return null
  }
}

export function saveDraft(identity, values) {
  try {
    sessionStorage.setItem(draftKey, JSON.stringify({identity,...values}))
  } catch {
    // A storage restriction still allows navigation within the current page.
  }
}
