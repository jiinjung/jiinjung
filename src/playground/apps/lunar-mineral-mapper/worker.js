importScripts('ort.wasm.min.js')
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('.',location.href).href
let session
onmessage=async ({data:{image,width,height,bmp}})=>{
 try{
  const {segment}=await import('./infer.mjs')
  if(!session){
    const parts=await Promise.all([0,1].map(async i=>{
      const response=await fetch('weights'+i+'.bin')
      if(!response.ok) throw Error('Unable to load model')
      return response.blob()
    }))
    session=await ort.InferenceSession.create(await new Blob(parts).arrayBuffer(),{executionProviders:['wasm']})
  }
  const readRows=bmp ? (await import('./pixels.mjs')).bmpReader(bmp) : (a,b)=>image.subarray(a*width,b*width)
  postMessage({status:'Running U-Net…'})
  const mask=await segment(session,ort,width,height,readRows,(a,b)=>postMessage({status:'Tiles   '+a+' / '+b}))
  postMessage({mask},[mask.buffer])
 }catch(e){postMessage({error:e.message})}
}
