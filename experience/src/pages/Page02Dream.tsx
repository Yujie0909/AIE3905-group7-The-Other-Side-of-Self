import type {ReactNode} from 'react';
import {useArtworkRegion} from './useArtworkRegion';
import {StaticLayout,StaticArrow} from './StaticLayout';
export function Page02Dream({voice,value,onChange,onSubmit,disabled,busy,clarification,onExit}:{voice:ReactNode;value:string;onChange:(v:string)=>void;onSubmit:()=>void;disabled:boolean;busy:boolean;clarification:ReactNode;onExit:()=>void}){
 const microphone=useArtworkRegion({x:985,y:840,width:78,height:78});
 return <StaticLayout page={2} title={'如果一切都能够实现，\n你希望过什么样的生活？'} body={<p>抛开现实的桎梏，描绘你理想中的生活。在那个世界里，你希望成为怎样的自己？</p>} onExit={onExit}>
  <div ref={microphone.ref} style={microphone.style} className="artwork-microphone"><div className="static-voice">{voice}</div><span className="static-mic-caption">点击开始说话</span></div>
  <div className="dream-capture">
  <div className="static-entry"><textarea aria-label="写下你向往的生活" maxLength={2000} value={value} onChange={e=>onChange(e.target.value)} placeholder="或者在这里输入你的想法…"/><button onClick={onSubmit} disabled={disabled} aria-label="构建我的世界">{busy?'…':<StaticArrow/>}</button></div>{clarification&&<div className="static-clarification glass-dialog" role="dialog" aria-label="理想生活的后续选择">{clarification}</div>}</div>
 </StaticLayout>
}
