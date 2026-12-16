export async function segment(session, ort, width, height, readRows, progress) {
  const mask = new Uint8Array(width * height)
  const core = 192
  const total = Math.ceil(width/core)*Math.ceil(height/core)
  let done = 0
  for (let y=0; y<height; y+=core) {
    const start = Math.max(0,y-32)
    const rows = await readRows(start,Math.min(height,y+224))
    for (let x=0; x<width; x+=core) {
      const input = new Float32Array(256*256)
      for (let j=0; j<256; j++) {
        const offset = (Math.max(0,Math.min(height-1,y+j-32))-start)*width
        for (let i=0; i<256; i++) {
          input[j*256+i] = rows[offset+Math.max(0,Math.min(width-1,x+i-32))]/255
        }
      }
      const {scores} = await session.run({image:new ort.Tensor('float32',input,[1,1,256,256])})
      const values = scores.data
      for(let j=0; j<Math.min(core,height-y); j++){
        for(let i=0; i<Math.min(core,width-x); i++){
          const p = (j+32)*256+i+32
          let best = 0
          for(let label=1; label<10; label++){
            if(values[label*65536+p]>values[best*65536+p]) best=label
          }
          mask[(y+j)*width+x+i]=best
        }
      }
      scores.dispose()
      await progress(++done,total)
    }
  }
  return mask
}
