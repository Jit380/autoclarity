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
  if (!record || record.schemaVersion !== 1 || Object.keys(record).length !== 7) return false
  if (!fields.every(field => Number.isInteger(record[field]) && record[field] >= 0 && record[field] <= 999999999)) return false
  const repair = catalog.repairs.find(item => item.id === record.repairId)
  const ids = record.questionIds
  return !!repair && Array.isArray(ids) && ids.length > 0 && ids.length === new Set(ids).size
    && ids.every(id => repair.questions.includes(id)) && total(record) === record.quotedTotalCents
}
