// Pass small blocks to the local decoder. Output stays silent.
class PairInput extends AudioWorkletProcessor {
  constructor(){
    super()
    this.samples=new Float32Array(2048)
    this.used=0
  }
  process(inputs){
    const data=inputs[0][0]
    if(data)for(const sample of data){
      this.samples[this.used++]=sample
      if(this.used===this.samples.length){
        this.port.postMessage(this.samples)
        this.used=0
      }
    }
    return true
  }
}
registerProcessor('pair-input',PairInput)
