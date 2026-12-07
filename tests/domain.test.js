import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseAmount,total,validRecord} from '../js/domain.js'
const catalog=JSON.parse(readFileSync(new URL('../data/repairs.json',import.meta.url)))
const fixture={schemaVersion:1,repairId:catalog.repairs[0].id,partsCents:4800,laborCents:10800,feeCents:800,quotedTotalCents:16400,questionIds:['labor-basis']}
for(const [value,expected] of [['0',0],['0.01',1],['12.3',1230],['',null],['-1',null],['1.999',null],['x',null],['99999999',null]]) test('parse '+JSON.stringify(value),()=>assert.equal(parseAmount(value),expected))
test('fixture and missing fee',()=>{assert.equal(total(fixture),16400);assert.equal(total({...fixture,feeCents:0})-fixture.quotedTotalCents,-800)})
test('valid saved estimate',()=>assert.ok(validRecord(fixture,catalog)))
for(const change of [{schemaVersion:2},{repairId:''},{questionIds:[]},{questionIds:['unknown']},{questionIds:['part','part']},{feeCents:-1},{feeCents:0},{name:'unexpected'},{partsCents:1.5}])test('reject '+JSON.stringify(change),()=>assert.equal(validRecord({...fixture,...change},catalog),false))

test('FTC prompts are valid for both repairs',()=>{
  for(const repair of catalog.repairs){
    assert.ok(validRecord({...fixture,repairId:repair.id,questionIds:['approval-limit','diagnostic-charge']},catalog))
  }
})

test('quote-only record keeps unknown amounts distinct from confirmed zero',()=>{
  const record={...fixture,schemaVersion:2,reviewMode:'learn',systemId:'air',symptomId:'maintenance',
    partsCents:null,laborCents:null,feeCents:0}
  assert.ok(validRecord(record,catalog))
  assert.equal(validRecord({...record,reviewMode:'itemized'},catalog),false)
  assert.equal(validRecord({...record,quotedTotalCents:-1},catalog),false)
})

import {compareRange, comparableLow} from '../js/price-logic.js'
test('range comparison reports the distance to the relevant edge in cents',()=>{
  assert.deepEqual(compareRange(42000,[335,394]),{position:'above',difference:2600})
  assert.deepEqual(compareRange(31000,[335,394]),{position:'below',difference:2500})
  assert.deepEqual(compareRange(39400,[335,394]),{position:'within',difference:0})
  assert.equal(compareRange(null,[335,394]),null)
  assert.equal(compareRange(40000,undefined),null)
})
test('lowest requires confirmed scope and valid amounts',()=>{
  const q=[{total:42000,scope:'front pads'},{total:36000,scope:'front pads'}]
  assert.equal(comparableLow(q,false),null)
  assert.equal(comparableLow(q,true),1)
  assert.equal(comparableLow([q[0],{...q[1],scope:''}],true),null)
  assert.equal(comparableLow([q[0],q[0]],true),-1)
})
