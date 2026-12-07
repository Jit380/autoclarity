export function compareRange(quoteCents, range) {
  if (quoteCents === null || !range) return null
  const [low,high] = range.map(value => value * 100)
  if (quoteCents < low) return {position:'below',difference:low-quoteCents}
  if (quoteCents > high) return {position:'above',difference:quoteCents-high}
  return {position:'within',difference:0}
}

export function comparableLow(quotes, confirmed) {
  if (!confirmed || quotes.length !== 2 || quotes.some(q=>q.total===null || !q.scope.trim())) return null
  if (quotes[0].total===quotes[1].total) return -1
  return quotes[0].total<quotes[1].total ? 0 : 1
}

export const models = {
  Toyota:['Camry','Corolla','RAV4','Highlander','Tacoma'],
  Honda:['Accord','Civic','CR-V','Pilot','Odyssey'],
  Ford:['F-150','Escape','Explorer','Fusion','Mustang'],
  Chevrolet:['Silverado 1500','Equinox','Malibu','Traverse','Tahoe'],
  Nissan:['Altima','Sentra','Rogue','Pathfinder','Frontier'],
  Hyundai:['Elantra','Sonata','Tucson','Santa Fe','Kona'],
  Kia:['Forte','Optima','Sportage','Sorento','Soul'],
  Subaru:['Outback','Forester','Impreza','Crosstrek','Legacy'],
  Other:['Other / not listed']
}
export const years = Array.from({length:38},(_,i)=>2027-i)
