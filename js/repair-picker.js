const categories = {
  brakes:'Brakes', engine:'Engine & maintenance', transmission:'Engine & maintenance',
  cooling:'Cooling', electrical:'Electrical', air:'Air & visibility',
  steering:'Steering & suspension', suspension:'Steering & suspension',
  tires:'Tires & wheels', exhaust:'Exhaust'
}
const format = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})

export function mountRepairPicker(host, catalog, systems, context, onPick) {
  const serviceSystem = new Map(systems.flatMap(system => system.repairs.map(id=>[id,system.id])))
  const services = catalog.repairs.filter(repair=>!repair.id.includes(':')).map(repair=>({
    ...repair, category: categories[serviceSystem.get(repair.id)] || 'Air & visibility'
  }))
  const groupNames=[...new Set(services.map(service=>service.category))]
  host.innerHTML=`
    <h2 tabindex="-1" id="picker-title">Find your repair</h2>
    <div class="catalog-filters">
      <div><label for="repair-search">Search repairs</label><input type="search" id="repair-search" placeholder="Try brakes or battery" autocomplete="off"></div>
      <div><label for="repair-category">Category</label><select id="repair-category"><option value="">All services</option>
        ${groupNames.map(group=>`<option>${group}</option>`).join('')}</select></div>
    </div>
    <p class="catalog-context" id="catalog-context"></p>
    <p id="repair-count" class="visually-hidden" role="status"></p>
    <div id="repair-results"></div>`
  const search=host.querySelector('#repair-search')
  const category=host.querySelector('#repair-category')
  const results=host.querySelector('#repair-results')
  let selected=''
  category.value=categories[context.system?.id] || ''
  function render() {
    const query=search.value.toLowerCase().trim().split(/\s+/)
    const matching=services.filter(service=>(!category.value || category.value===service.category) &&
        query.every(word=>`${service.label} ${service.category} ${service.clue||''}`.toLowerCase().includes(word)))
    host.querySelector('#catalog-context').textContent=context.system && !search.value && category.value===categories[context.system.id]
      ? 'Vehicle explorer · '+context.system.title+' · Published U.S. ranges' : 'Published U.S. ranges'
    host.querySelector('#repair-count').textContent=`${matching.length} matching repairs`
    results.innerHTML=matching.length?groupNames.map(group=>{
      const rows=matching.filter(service=>service.category===group)
      return rows.length?`<section class="catalog-group"><h3>${group}</h3>${rows.map(service=>`<button type="button" class="catalog-row" data-repair-id="${service.id}">
        <span>${service.label}${service.id===selected?'<small>Selected from your review</small>':''}</span>
        <span class="catalog-price">${service.price?service.price.range.map(n=>format.format(n)).join('–'):'See cost details'}</span>
        <span aria-hidden="true">›</span>
      </button>`).join('')}</section>`:''
    }).join(''):'<p>No matches. Try another term or category.</p>'
  }
  search.addEventListener('input',()=>{
    if (search.value.trim() && category.value) category.value=''
    render()
  })
  category.addEventListener('change',render)
  results.addEventListener('click',event=>{
    const row=event.target.closest('[data-repair-id]')
    if(row)onPick(row.dataset.repairId)
  })
  return {
    show(repairId,focus) {
      selected=repairId
      render()
      if(focus)host.querySelector('#picker-title').focus()
    }
  }
}
