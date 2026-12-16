import {classify,methods,rockNames,rockMap} from './rocks.mjs'
import {boundaries} from './boundaries.mjs'
import {addVoid,bitmap,bmpReader,gray,png} from './pixels.mjs'
const el=id=>document.getElementById(id)
const labels=['Void','Fe','FeS','MO','Py','Pl','Si','Ol','LSMC','Na']
const colors=[[158,1,66],[216,66,77],[245,121,72],[253,190,110],[254,237,161],[240,249,168],[190,229,160],[115,199,164],[55,141,186],[94,79,162]]
const modes=[...document.querySelectorAll('.modes button')]
let current,mask,worker,busy=false,mode=1,loading=false
function fit(){
 if(!current)return
 const scale=Math.min(el('stage').clientWidth/current.width,el('stage').clientHeight/current.height)
 el('frame').style.width=current.width*scale+'px'
 el('frame').style.height=current.height*scale+'px'
 if(mask)drawEdges()
}
new ResizeObserver(fit).observe(el('stage'))
function view(next){
 mode=next
 modes.forEach((button,i)=>{
  button.classList.toggle('active',i===mode)
  button.disabled=i>0&&!mask
 })
 el('map').hidden=mode===0||mode===4
 el('edges').hidden=mode!==4
 el('settings').hidden=mode!==4
 el('map').style.clipPath=mode===1?'inset(0 0 0 var(--cut))':'none'
 el('map').style.opacity=mode===2?el('alpha').value/100:1
 el('opacity').hidden=mode!==2
 el('detail').textContent=mode===1?'Drag to compare':''
 for(const id of ['slide','handle','left','right'])el(id).hidden=mode!==1
}
modes.forEach((button,i)=>button.onclick=()=>view(i))
el('slide').oninput=()=>el('frame').style.setProperty('--cut',el('slide').value+'%')
el('alpha').oninput=()=>view(2)
function draw(canvas,values,isMask){
 const {width,height,step}=current
 canvas.width=Math.ceil(width/step)
 canvas.height=Math.ceil(height/step)
 const ctx=canvas.getContext('2d')
 const frame=ctx.createImageData(canvas.width,canvas.height)
 let p=0
 for(let y=0;y<height;y+=step){
  for(let x=0;x<width;x+=step){
   const value=values[isMask?y*width+x:p/4]
   if(isMask)frame.data.set(colors[value],p)
   else frame.data[p]=frame.data[p+1]=frame.data[p+2]=value
   frame.data[p+3]=255
   p+=4
  }
 }
 ctx.putImageData(frame,0,0)
}
function drawEdges(){
 const canvas=el('edges')
 const cols=el('base').width
 const rows=el('base').height
 const dpr=Math.min(2,window.devicePixelRatio||1)
 const cssW=el('frame').clientWidth||cols
 const cssH=el('frame').clientHeight||rows
 canvas.width=Math.max(1,Math.round(cssW*dpr))
 canvas.height=Math.max(1,Math.round(cssH*dpr))
 const ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,canvas.width,canvas.height)
 if(!mask||!current||!cols||!rows)return
 const {width,height,step}=current
 const labels=new Uint8Array(cols*rows)
 let i=0
 for(let y=0;y<height;y+=step){
  for(let x=0;x<width;x+=step)labels[i++]=mask[y*width+x]
 }
 const image=ctx.createImageData(canvas.width,canvas.height)
 const data=image.data
 const sx=canvas.width/cols
 const sy=canvas.height/rows
 const paint=(x,y,rgb)=>{
  if(x<0||y<0||x>=canvas.width||y>=canvas.height)return
  const p=(y*canvas.width+x)*4
  data[p]=rgb[0];data[p+1]=rgb[1];data[p+2]=rgb[2];data[p+3]=230
 }
 for(let y=0;y<rows;y++){
  for(let x=0;x<cols;x++){
   const id=labels[y*cols+x]
   const rgb=colors[id]
   if(x+1<cols&&labels[y*cols+x+1]!==id){
    const X=Math.round((x+1)*sx)
    const y0=Math.round(y*sy), y1=Math.round((y+1)*sy)
    for(let py=y0;py<y1;py++)paint(X,py,rgb)
   }
   if(y+1<rows&&labels[(y+1)*cols+x]!==id){
    const Y=Math.round((y+1)*sy)
    const x0=Math.round(x*sx), x1=Math.round((x+1)*sx)
    for(let px=x0;px<x1;px++)paint(px,Y,rgb)
   }
  }
 }
 ctx.putImageData(image,0,0)
}
let original, predictions=[], rockId, revision=0, updating=false
methods.forEach((name,i)=>el('method').add(new Option(name,i)))
function updateRock(){
 const method=Number(el('method').value)
 const votes=rockNames.map((_,id)=>predictions.filter(v=>v===id).length)
 const top=Math.max(...votes)
 const tie=votes.filter(n=>n===top).length>1
 rockId=method>=0?predictions[method]:tie?undefined:votes.indexOf(top)
 el('rockSave').disabled=updating||rockId===undefined
 el('votes').innerHTML=predictions.map((id,i)=>'<div>'+methods[i]+'<b>'+['IB','OB','PB'][id]+'</b></div>').join('')
 el('agreement').textContent=''
 if(!predictions.length){
  el('rockName').textContent=mask?'No non-void pixels':'Run segmentation'
 }else if(rockId===undefined){
  el('rockName').textContent='Tied vote'
  el('agreement').textContent='Choose a classifier to export a rock ID.'
 }else{
  el('rockName').textContent=rockId+' · '+rockNames[rockId]
  el('agreement').textContent=votes[rockId]+' of 6 models predict this type · Void excluded'
 }
}
el('method').onchange=updateRock
function describeThreshold(){
 el('cutInfo').textContent=el('enable').checked?
  'U-Net void + intensity ≤ '+el('cutoff').value+' / 255':'U-Net void only'
}
function result(data){
 original=data
 refresh(true)
}
async function refresh(reset=false){
 describeThreshold()
 const token=++revision
 const desired=reset?4:mode
 let adjusted=original
 if(original&&el('enable').checked){
  updating=true
  for(const name of ['save','outline','rockSave'])el(name).disabled=true
  el('cutInfo').textContent='Updating void…'
  try{
   adjusted=await addVoid(original,current,Number(el('cutoff').value),()=>token!==revision)
  }catch(error){
   if(token!==revision)return
   el('enable').checked=false
   status('Threshold failed. Using U-Net mask. '+error.message)
  }
  if(token!==revision)return
 }
 updating=false
 describeThreshold()
 renderMask(adjusted,desired)
}
el('enable').onchange=()=>refresh()
for(const id of ['num','cutoff']){
 el(id).oninput=()=>{
  if(el(id).value==='')return
  const value=Math.min(255,Math.max(0,Math.round(Number(el(id).value))))
  el('num').value=el('cutoff').value=value
  el('enable').checked=true
  refresh()
 }
}
el('num').onblur=()=>el('num').value=el('cutoff').value
describeThreshold()
function renderMask(data,desired){

 mask=data
 const counts=Array(10).fill(0)
 if(mask){
  for(const id of mask)counts[id]++
  draw(el('map'),mask,true)
  if(mask)drawEdges()
 }
 el('legend').innerHTML=labels.map((label,i)=>{
  const percent=mask?100*counts[i]/mask.length:0
  const text=counts[i]&&percent<0.01?'&lt;0.01':percent.toFixed(2)
  return '<div class="phase"><i style="background:rgb('+colors[i]+')"></i>'+label+'<div><b style="width:'+percent+'%"></b></div><span>'+(mask?text:'—')+'</span></div>'
 }).join('')
 el('save').disabled=!mask
 el('outline').disabled=!mask
 predictions=mask?classify(counts):[]
 updateRock()
 view(mask?desired:0)
}
function status(text){el('status').textContent=text}
async function load(file,index){
 if(busy||loading)return
 loading=true
 el('run').disabled=true
 status('Reading image…')
 try{
  const example=index!==undefined
  const source=example?'field'+index:file.name
  let bmp,image,width,height,preview
  if(/\.bmp$/i.test(source)){
   bmp=await bitmap(file)
   ;({width,height}=bmp)
  }else{
   const decoded=await createImageBitmap(example?await (await fetch(source+'.png')).blob():file)
   width=decoded.width
   height=decoded.height
   if(width*height>64000000||Math.max(width,height)>16384)throw Error('For large images, use uncompressed BMP.')
   const canvas=document.createElement('canvas')
   canvas.width=width
   canvas.height=height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(decoded,0,0)
   decoded.close()
   const pixels=ctx.getImageData(0,0,width,height).data
   image=new Uint8Array(width*height)
   for(let i=0;i<image.length;i++)image[i]=gray(pixels[4*i],pixels[4*i+1],pixels[4*i+2])
  }
  const step=Math.ceil(Math.max(width,height)/1600)
  if(step===1&&image)preview=image
  else{
   preview=new Uint8Array(Math.ceil(width/step)*Math.ceil(height/step))
   const read=bmp?bmpReader(bmp):(a,b)=>image.subarray(a*width,b*width)
   let p=0
   for(let y=0;y<height;y+=step){
    const line=await read(y,y+1)
    for(let x=0;x<width;x+=step)preview[p++]=line[x]
   }
  }
  let data
  if(example){
   const response=await fetch(source+'.mask')
   if(response.ok){
    const cached=new Uint8Array(await response.arrayBuffer())
    if(cached.length===width*height)data=cached
   }
  }
  current={image,bmp,width,height,step,source}
  el('name').textContent=example?'Example 0'+(index+1):source
  el('size').textContent=width+' × '+height
  document.querySelectorAll('#samples button').forEach((b,i)=>b.classList.toggle('chosen',i===index))
  fit()
  draw(el('base'),preview,false)
  result(data)
  status(data?'Precomputed · Notebook crop':'Ready to segment')
 }catch(e){status(e.message)}
 finally{loading=false;el('run').disabled=!current}
}
function stop(message){
 worker?.terminate()
 worker=null
 finish(message)
}
function finish(message){
 busy=false
 el('open').disabled=false
 el('run').textContent='Run segmentation'
 document.querySelectorAll('#samples button').forEach(b=>b.disabled=false)
 status(message)
}
el('run').onclick=()=>{
 if(busy)return stop('Cancelled')
 if(!current||loading)return
 try{
  busy=true
  el('open').disabled=true
  document.querySelectorAll('#samples button').forEach(b=>b.disabled=true)
  el('run').textContent='Cancel'
  status(worker?'Running U-Net…':'Loading model…')
  worker??=new Worker('worker.js')
  worker.onerror=e=>stop(e.message||'Worker unavailable')
  worker.onmessage=({data})=>{
   if(data.error)return stop(data.error)
   if(data.status)return status(data.status)
   result(data.mask)
   finish('Complete · Processed locally')
  }
  worker.postMessage(current)
 }catch(e){stop(e.message)}
}
async function download(outlines,rock=false){
 const {width,height,source}=current
 try{
  const link=document.createElement('a')
  const pixels=rock?rockMap(mask,rockId):outlines?boundaries(mask,width,height):mask
  const palette=rock?null:outlines?[[0,0,0],...colors]:colors
  const suffix=rock?'_rock_'+rockId+'.png':outlines?'_boundaries.png':'_mineral_mask.png'
  link.href=URL.createObjectURL(await png(pixels,width,height,palette,outlines))
  link.download=source.replace(/\.[^.]+$/,'')+suffix
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch(e){status(e.message)}
}
el('rockSave').onclick=()=>download(false,true)
el('save').onclick=()=>download(false)
el('outline').onclick=()=>download(true)
document.addEventListener('dragover',event=>{
 event.preventDefault()
 if(!busy&&!loading)el('stage').classList.add('drag')
})
document.addEventListener('dragleave',event=>{
 if(!event.relatedTarget)el('stage').classList.remove('drag')
})
document.addEventListener('drop',event=>{
 event.preventDefault()
 el('stage').classList.remove('drag')
 const file=event.dataTransfer.files[0]
 if(file)load(file)
})
document.addEventListener('paste',event=>{
 const image=Array.from(event.clipboardData.files).find(file=>file.type.startsWith('image/'))
 if(image)load(image)
})
el('open').onclick=()=>el('file').click()
el('file').onchange=e=>{
 if(e.target.files.length)load(e.target.files[0])
 e.target.value=''
}
for(let i=0;i<3;i++){
 const button=document.createElement('button')
 button.innerHTML='<img alt="Example '+(i+1)+'" src="field'+i+'.png">'
 button.onclick=()=>load(null,i)
 el('samples').append(button)
}
load(null,1)
