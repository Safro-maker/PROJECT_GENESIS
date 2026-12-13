const {test}=require('node:test')
const assert=require('node:assert/strict')
require('../src/archive.js')
const state={month:0,rng:1,seed:'Истра🌍',count:8,temperature:0,land:.48,
  nations:Array.from({length:8},(_,id)=>({id,name:['А','A'],color:'#38bbaa',gdp:1,territory:1,capital:id,alive:true,roads:40,transport:2,priority:null})),
  regions:Array.from({length:8},(_,id)=>({id,owner:id,pop:1,neighbors:[],roads:40,towns:[],expansion:0})),
  history:[{month:0,world:{gdp:8,pop:8,life:50,tech:1,trade:1,stability:1,inequality:1,territory:0},nations:[]}],agents:[],events:[],links:[]}
const view={role:'observer'}
test('Portable save keeps all fields and Unicode',()=>{
  assert.deepEqual(Archive.decode(Archive.encode(state,view)),{state,view})
})
test('Reject damaged, unsupported, or invalid saves',()=>{
  const text=Archive.encode(state,view)
  assert.throws(()=>Archive.decode(text.replace('Истра','Искра')),/checksum/)
  assert.throws(()=>Archive.decode(text.replace('"version":2','"version":3')),/version/)
  assert.throws(()=>Archive.decode(Archive.encode({...state,count:999},view)),/data/)
})
