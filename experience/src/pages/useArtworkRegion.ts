import {useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
/** Map artwork pixels through the image's actual cover camera, including crop. */
export function useArtworkRegion(region:{x:number;y:number;width:number;height:number}){
 const ref=useRef<HTMLDivElement>(null),[style,setStyle]=useState<CSSProperties>({visibility:'hidden'});
 const {x,y,width,height}=region;
 useLayoutEffect(()=>{
  const host=ref.current,image=host?.closest('main')?.querySelector<HTMLImageElement>(':scope > img');
  if(!host||!image)return;
  let active=true;
  const read=()=>{if(!active)return;const r=image.getBoundingClientRect(),parent=host.offsetParent?.getBoundingClientRect();if(!parent||!r.width)return;
   const iw=image.naturalWidth||2048,ih=image.naturalHeight||1152,s=Math.max(r.width/iw,r.height/ih);
   const p=getComputedStyle(image).objectPosition.split(' ').map(v=>parseFloat(v)/100);
   setStyle({left:r.left-parent.left+(r.width-iw*s)*(p[0]??.5)+x*s,top:r.top-parent.top+(r.height-ih*s)*(p[1]??.5)+y*s,width:width*s,height:height*s});
  };
  read();const observer=new ResizeObserver(read);observer.observe(image);image.addEventListener('load',read);
  return()=>{active=false;observer.disconnect();image.removeEventListener('load',read)};
 },[x,y,width,height]);
 return {ref,style};
}
