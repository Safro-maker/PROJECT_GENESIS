const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../src/archive.js')
const state={month:0,rng:1,seed:'Истра🌍',count:8,temperature:0,land:.48,
  nations:Array.from({length:8},(_,id)=>({id,name:['А','A'],color:'#38bbaa',gdp:1,alive:true})),
  regions:Array.from({length:8},(_,id)=>({id,owner:id,pop:1,neighbors:[]})),
  history:[{}],agents:[],events:[],links:[]}
const view={role:'observer'}
test('Portable save keeps all fields and Unicode',()=>{
  assert.deepEqual(Archive.decode(Archive.encode(state,view)),{state,view})
})
test('Reject damaged, unsupported, or invalid saves',()=>{
  const text=Archive.encode(state,view)
  assert.throws(()=>Archive.decode(text.replace('Истра','Искра')),/checksum/)
  assert.throws(()=>Archive.decode(text.replace('"version":1','"version":2')),/version/)
  assert.throws(()=>Archive.decode(Archive.encode({...state,count:999},view)),/data/)
})
