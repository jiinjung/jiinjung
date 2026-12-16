export function gray(r,g,b){
  return (19595*r+38470*g+7471*b+32768)>>>16
}
export async function bitmap(file){
  const header=new DataView(await file.slice(0,54).arrayBuffer())
  const int=offset=>header.getUint32(offset,true)
  const width=header.getInt32(18,true), h=header.getInt32(22,true), height=Math.abs(h)
  const offset=int(10), bytes=header.getUint16(28,true)/8, dib=int(14)
  const stride=Math.ceil(width*bytes/4)*4
  if(header.getUint16(0,true)!==19778 || dib<40 || int(30)!==0 || ![1,3,4].includes(bytes) ||
     width<=0 || !height || offset<14+dib || offset+height*stride>file.size)
    throw Error('Choose an uncompressed 8, 24 or 32-bit BMP.')
  const palette=[]
  if(bytes===1){
    const n=int(46)||256
    if(n>256 || 14+dib+n*4>offset) throw Error('Invalid BMP palette')
    const colors=new Uint8Array(await file.slice(14+dib,14+dib+n*4).arrayBuffer())
    for(let p=0;p<colors.length;p+=4) palette.push(gray(colors[p+2],colors[p+1],colors[p]))
  }
  return {file,width,height,offset,bytes,stride,palette,bottom:h>0}
}
export function bmpReader({file,width,height,offset,bytes,stride,palette,bottom}){
  return async (start,end)=>{
    const from=offset+(bottom?height-end:start)*stride
    const data=new Uint8Array(await file.slice(from,from+(end-start)*stride).arrayBuffer())
    const pixels=new Uint8Array(width*(end-start))
    for(let y=start;y<end;y++){
      let p=(bottom?end-1-y:y-start)*stride
      for(let x=0;x<width;x++,p+=bytes)
        pixels[(y-start)*width+x]=bytes===1?palette[data[p]]:gray(data[p+2],data[p+1],data[p])
    }
    return pixels
  }
}
function uint(n){
  return new Uint8Array([n>>>24,n>>>16,n>>>8,n])
}
function chunk(name,data){
  const tag=new TextEncoder().encode(name)
  let crc=-1
  for(const block of [tag,data]){
    for(const byte of block){
      crc^=byte
      for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
  }
  return new Blob([uint(data.length),tag,data,uint(~crc)])
}
export async function png(mask,width,height,palette,transparent=false){
  let row=0
  const stream=new ReadableStream({
    pull(controller){
      const n=Math.min(64,height-row)
      const block=new Uint8Array((width+1)*n)
      for(let i=0;i<n;i++,row++) block.set(mask.subarray(row*width,(row+1)*width),i*(width+1)+1)
      controller.enqueue(block)
      if(row===height) controller.close()
    }
  })
  const compressed=await new Response(stream.pipeThrough(new CompressionStream('deflate'))).arrayBuffer()
  const header=new Uint8Array([...uint(width),...uint(height),8,palette?3:0,0,0,0])
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
    ...(palette?[chunk('PLTE',new Uint8Array(palette.flat()))]:[]),...(transparent?[chunk('tRNS',new Uint8Array([0,255]))]:[]),chunk('IDAT',new Uint8Array(compressed)),
    chunk('IEND',new Uint8Array())],{type:'image/png'})
}

export async function addVoid(raw,source,threshold,cancelled){
  const {width,height,bmp,image}=source
  const read=bmp?bmpReader(bmp):(a,b)=>image.subarray(a*width,b*width)
  const adjusted=raw.slice()
  for(let y=0;y<height;y+=256){
    const pixels=await read(y,Math.min(y+256,height))
    if(cancelled())return
    const start=y*width
    for(let i=0;i<pixels.length;i++){
      if(pixels[i]<=threshold)adjusted[start+i]=0
    }
  }
  return adjusted
}
