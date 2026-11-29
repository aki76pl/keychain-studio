// Signed distance in raster cells, using an eight-neighbor chamfer transform.
export function signedDistance(mask,width,height) {
  function distance(to) {
    const result=Float32Array.from(mask,value=>value===to?0:1e6)
    for(const dir of [1,-1]) {
      const first=dir===1?0:mask.length-1
      for(let i=first;i>=0&&i<mask.length;i+=dir) {
        const x=i%width, y=Math.floor(i/width)
        const prevRow=y-dir
        let d=result[i]
        if(x-dir>=0&&x-dir<width) d=Math.min(d,result[i-dir]+1)
        if(prevRow>=0&&prevRow<height) {
          d=Math.min(d,result[i-dir*width]+1)
          if(x>0) d=Math.min(d,result[i-dir*width-1]+Math.SQRT2)
          if(x<width-1) d=Math.min(d,result[i-dir*width+1]+Math.SQRT2)
        }
        result[i]=d
      }
    }
    return result
  }
  const outside=distance(1)
  const inside=distance(0)
  return outside.map((value,i)=>mask[i]?-inside[i]+.5:value-.5)
}

// Fill the interior of each column and join gaps between neighboring letters.
export function joinTextOutline(mask,width,height,bridgeRadius) {
  let previousX=-1,previousY=0,previousTop=0,previousBottom=0
  for(let x=0;x<width;x++){
    let top=height,bottom=-1
    for(let y=0;y<height;y++)if(mask[y*width+x]){
      top=Math.min(top,y)
      bottom=y
    }
    if(bottom<0)continue
    const center=(top+bottom)/2
    if(previousX>=0&&x>previousX+1){
      for(let column=previousX;column<=x;column++){
        const y=Math.round(previousY+(center-previousY)*(column-previousX)/(x-previousX))
        for(let row=Math.max(0,y-bridgeRadius);row<=Math.min(height-1,y+bridgeRadius);row++)mask[row*width+column]=1
      }
    }
    if(x===previousX+1&&previousX>=0){
      if(top>previousBottom)top=previousBottom
      if(bottom<previousTop)bottom=previousTop
    }
    for(let y=top;y<=bottom;y++)mask[y*width+x]=1
    previousX=x
    previousY=center
    previousTop=top
    previousBottom=bottom
  }
  return mask
}

export function outlineAnchor(mask,w,h,side){
  const horizontal=side!=='top'
  const direction=side==='right'?-1:1
  let first=Infinity,other=0,total=0,count=0
  for(let i=0;i<mask.length;i++){
    if(!mask[i])continue
    const x=i%w,y=Math.floor(i/w)
    const a=(horizontal?x:y)*direction,b=horizontal?y:x
    if(a<first){first=a;total=0;count=0}
    if(a===first){total+=b;count++}
  }
  if(!count)throw new Error('Brak widocznych liter. Wpisz napis główny lub drugą linię.')
  const edge=first*direction
  const midpoint=total/count
  let distance=Infinity
  for(let b=0;b<(horizontal?h:w);b++){
    if(mask[horizontal?b*w+edge:edge*w+b]&&Math.abs(b-midpoint)<distance){
      other=b
      distance=Math.abs(b-midpoint)
    }
  }
  return horizontal?[edge,other]:[other,edge]
}
