import m from './models.mjs'

export const rockNames=['Ilmenite basalt','Olivine basalt','Pigeonite basalt']
export const methods=['Gaussian NB','SVM (RBF)','Logistic regression','Random forest','MLP','XGBoost']
const argmax=values=>values.indexOf(Math.max(...values))
function svm(x){
  const kernels=m.sv.map(vector=>Math.exp(-m.gamma*vector.reduce((s,v,i)=>s+(v-x[i])**2,0)))
  const start=[0,m.n[0],m.n[0]+m.n[1]]
  const votes=[0,0,0]
  let pair=0
  for(let i=0;i<2;i++){
    for(let j=i+1;j<3;j++){
      let value=m.bias[pair++]
      for(let k=start[i];k<start[i]+m.n[i];k++)value+=m.dual[j-1][k]*kernels[k]
      for(let k=start[j];k<start[j]+m.n[j];k++)value+=m.dual[i][k]*kernels[k]
      votes[value>0?i:j]++
    }
  }
  return argmax(votes)
}
function forest(x){
  const votes=[0,0,0]
  for(const tree of m.forest){
    let node=tree[0]
    while(node.length===4){
      const [feature,split,left,right]=node
      node=tree[x[feature]<=split?left:right]
    }
    node.forEach((p,i)=>votes[i]+=p)
  }
  return argmax(votes)
}
function boost(x){
  const scores=[0.5,0.5,0.5]
  m.boost.forEach((tree,i)=>{
    let node=tree[0]
    while(node[2]>=0){
      const [feature,split,left,right]=node
      node=tree[x[feature]<Math.fround(split)?left:right]
    }
    scores[i%3]=Math.fround(scores[i%3]+Math.fround(node[1]))
  })
  return argmax(scores)
}
export function predict(features){
  const x=features.map((v,i)=>(v-m.mean[i])/m.scale[i])
  const bayes=m.theta.map((mean,i)=>x.reduce((sum,v,j)=>{
    const variance=m.variance[i][j]
    return sum-0.5*(Math.log(variance)+(v-mean[j])**2/variance)
  },Math.log(m.prior[i])))
  const logits=m.lr.map((row,i)=>row.reduce((sum,w,j)=>sum+w*x[j],m.intercept[i]))
  let layer=x
  m.layers.forEach(([weights,bias],i)=>{
    layer=bias.map((b,j)=>{
      const value=layer.reduce((sum,v,k)=>sum+weights[k][j]*v,b)
      return i===m.layers.length-1?value:Math.max(0,value)
    })
  })
  const floats=x.map(Math.fround)
  return [argmax(bayes),svm(x),argmax(logits),forest(floats),argmax(layer),boost(floats)]
}
export function classify(counts){
  const total=counts.slice(1).reduce((a,b)=>a+b,0)
  if(!total)return []
  const features=[counts[7],counts[4],counts[5],counts[8],counts[6],counts[1]+counts[2]+counts[3]]
  return predict(features.map(n=>n/total))
}
export function rockMap(mask,id){
  return mask.map(label=>label===0?255:id)
}
