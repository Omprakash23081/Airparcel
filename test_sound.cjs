const fs=require('node:fs'),assert=require('node:assert/strict')
const codec=Function(fs.readFileSync('pair-sound.js','utf8')+';return PairSound')()
let seed=1001
const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
for(const rate of [44100,48000]){
 for(let j=0;j<10;j++){
  const bytes=Uint8Array.from({length:222},()=>Math.floor(rand()*256))
  const sound=codec.render(bytes,rate)
  const signal=new Float32Array(sound.length+rate)
  const start=Math.round(rand()*rate*.6)
  for(let i=0;i<signal.length;i++){
    const sample=t=>sound[Math.round(t*(1+(j-5)*.000015))]||0
    signal[i]=.5*sample(i-start)+.12*sample(i-start-Math.round(rate*.009))+.07*sample(i-start-Math.round(rate*.031))+.06*(rand()-.5)
  }
  let result,locked=false
  const feed=codec.receiver(rate,data=>result=data,()=>locked=true)
  for(let i=0;i<signal.length&&result===undefined;i+=2048)feed(signal.subarray(i,i+2048))
  assert(locked && result && Buffer.from(bytes).equals(Buffer.from(result)),rate+' trial '+j)
 }
}
console.log('20 simulated sound links passed with noise, clock drift and echoes')

const {encodeAnswer,decodeAnswer}=Function(fs.readFileSync('pair-sound.js','utf8')+';return {encodeAnswer,decodeAnswer}')()
const hosts=[['192.168.1.12',59999],['01234567-89ab-cdef-0123-456789abcdef.local',9999],['fe80::abc',55444]]
const fields=['name','password','ef'.repeat(32),'0','active',5000,262144,hosts]
const raw=JSON.stringify(fields)
assert.equal(decodeAnswer(encodeAnswer(raw,true)),raw)
assert(encodeAnswer(raw,true).length<raw.length)
assert.equal(decodeAnswer(encodeAnswer(raw,false)),raw)
fields[4]='passive'
assert.equal(decodeAnswer(encodeAnswer(JSON.stringify(fields),true)),JSON.stringify(fields))
console.log('Compact and legacy sound formats passed')
