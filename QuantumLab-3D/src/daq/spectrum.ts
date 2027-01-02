import { gaussian, mulberry32 } from './random'

export function noisy(values:number[],sigma:number,seed:number){
  if(!Number.isFinite(sigma)||sigma<0||sigma>100||!Number.isInteger(seed)||seed<0||seed>0xffffffff)
    throw Error('Шум от 0 до 100 В, seed от 0 до 4294967295.')
  const random=mulberry32(seed)
  return values.map(v=>v+sigma*gaussian(random))
}

// Hann window, zero padding and in-place radix-2 FFT.
export function spectrum(samples:number[],dt:number){
  const n=samples.length
  if(n<8||n>100000||!(dt>0)||!Number.isFinite(1/dt)) return null
  const size=2**Math.ceil(Math.log2(n))
  const re=new Float64Array(size), im=new Float64Array(size)
  if(samples.every((v,i)=>v===samples[i%2])){
    const amps=Array<number>(size/2+1).fill(0)
    amps[size/2]=Math.abs(samples[1]-samples[0])/2
    return {amps,peak:amps[size/2]?size/2:0,spacing:1/(size*dt)}
  }
  const mean=samples.reduce((a,b)=>a+b,0)/n
  let sum=0
  samples.forEach((v,i)=>{
    const w=0.5-0.5*Math.cos(2*Math.PI*i/n)
    re[i]=w*(v-mean)
    sum+=w
  })
  for(let i=1,j=0;i<size;i++){
    let bit=size>>1
    while(j&bit){j^=bit;bit>>=1}
    j^=bit
    if(i<j){const t=re[i];re[i]=re[j];re[j]=t}
  }
  for(let width=2;width<=size;width*=2){
    for(let k=0;k<width/2;k++){
      const arg=-2*Math.PI*k/width
      const c=Math.cos(arg),s=Math.sin(arg)
      for(let i=k;i<size;i+=width){
        const j=i+width/2
        const a=re[j]*c-im[j]*s,b=re[j]*s+im[j]*c
        re[j]=re[i]-a;im[j]=im[i]-b
        re[i]+=a;im[i]+=b
      }
    }
  }
  const amps=Array.from({length:size/2+1},(_,i)=>i===0?0:Math.hypot(re[i],im[i])*(i===size/2?1:2)/sum)
  const peak=amps.reduce((best,a,i)=>a>amps[best]?i:best,0)
  return {amps,peak,spacing:1/(size*dt)}
}
