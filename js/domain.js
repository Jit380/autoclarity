export const key = 'autoclarity.demoEstimate.v1'
export const fields = ['partsCents', 'laborCents', 'feeCents', 'quotedTotalCents']
export const labels = ['Parts', 'Labor', 'Additional fee', 'Quoted total']
export const money = cents => new Intl.NumberFormat('en-US', {style:'currency', currency:'USD'}).format(cents / 100)
export function parseAmount(value) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(value).trim())
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null
}
export function total(record) {
  return record.partsCents + record.laborCents + record.feeCents
}
export function validRecord(record, catalog) {
  if (!record) return false
  const withDecision = record.schemaVersion === 3
  const connected = record.schemaVersion === 2 || withDecision
  if (connected) {
    if (Object.keys(record).length !== (withDecision ? 11 : 10) || !['itemized','learn'].includes(record.reviewMode)) return false
    if (!['systemId','symptomId'].every(k => typeof record[k] === 'string' && /^[a-z-]*$/.test(record[k]))) return false
  } else if (record.schemaVersion !== 1 || Object.keys(record).length !== 7) return false
  if (withDecision) {
    const d=record.decision
    const shortStrings=(object,keys,limit)=>!!object && keys.every(key=>typeof object[key]==='string' && object[key].length<=limit)
    if (!d || typeof d.confirmed!=='boolean' || !shortStrings(d.vehicle,['year','make','model'],50) ||
        !Array.isArray(d.quotes) || d.quotes.length!==2 ||
        !d.quotes.every(q=>shortStrings(q,['total','scope','parts','warranty'],100)) ||
        !Array.isArray(d.flags) || d.flags.length>5 || !d.flags.every(flag=>typeof flag==='string' && flag.length<=20)) return false
  }
  const partial = connected && record.reviewMode === 'learn'
  if (!fields.every(field => (partial && record[field] === null) ||
      (Number.isInteger(record[field]) && record[field] >= 0 && record[field] <= 999999999))) return false
  const repair = catalog.repairs.find(item => item.id === record.repairId)
  const ids = record.questionIds
  return !!repair && Array.isArray(ids) && ids.length > 0 && ids.length === new Set(ids).size
    && ids.every(id => repair.questions.includes(id)) && (partial || total(record) === record.quotedTotalCents)
}
