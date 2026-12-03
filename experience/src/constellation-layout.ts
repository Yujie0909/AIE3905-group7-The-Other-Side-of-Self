/** Bounded layout work on data/viewport changes only; no animation loop. */
export interface CloudBox {x:number;y:number;width:number;height:number}
export function placeConstellation(input:CloudBox[],width:number,height:number){
 const margin=8,bounds={left:width*.47,right:width*.96,top:height*.08,bottom:height*.63},placed:CloudBox[]=[];
 const overlaps=(a:CloudBox,b:CloudBox)=>Math.abs(a.x-b.x)<(a.width+b.width)/2+margin&&Math.abs(a.y-b.y)<(a.height+b.height)/2+margin;
 for(const box of input){
  const minX=bounds.left+box.width/2,maxX=bounds.right-box.width/2,minY=bounds.top+box.height/2,maxY=bounds.bottom-box.height/2;
  const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
  const origin={...box,x:clamp(box.x,minX,maxX),y:clamp(box.y,minY,maxY)};let chosen=origin;
  if(placed.some(b=>overlaps(origin,b))){let best=Infinity;
   for(let y=minY;y<=maxY;y+=12)for(let x=minX;x<=maxX;x+=12){const distance=(x-origin.x)**2+(y-origin.y)**2;if(distance>=best)continue;const candidate={...box,x,y};if(!placed.some(b=>overlaps(candidate,b))){chosen=candidate;best=distance}}
  }
  placed.push(chosen);
 }
 return placed;
}
