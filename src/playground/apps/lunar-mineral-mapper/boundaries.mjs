// Index zero is transparent. Each side of an interface retains its own class + 1.
export function boundaries(mask,width,height,step=1){
  const stride=Math.ceil(width/step)
  const edges=new Uint8Array(stride*Math.ceil(height/step))
  const rowStep=step*width
  let pixel=0
  for(let y=0;y<height;y+=step){
    for(let x=0;x<width;x+=step,pixel++){
      const p=y*width+x
      const label=mask[p]
      if((x>0 && mask[p-step]!==label) ||
         (x+step<width && mask[p+step]!==label) ||
         (y>0 && mask[p-rowStep]!==label) ||
         (y+step<height && mask[p+rowStep]!==label)){
        edges[pixel]=label+1
      }
    }
  }
  return edges
}
