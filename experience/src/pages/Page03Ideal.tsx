import {useState,type ReactNode} from 'react';
import {GeneratedImageView,TaskFeedback} from '../AIComponents';
import type {GeneratedImage} from '../api';
import type {Task} from '../ai-session';
import {StaticLayout,StaticArrow} from './StaticLayout';
export function Page03Ideal({onRegenerate,onAdjust,onContinue,adjustment,onExit,onBack,task,onQuery,onCancel,canContinue}:{onRegenerate:()=>void;onAdjust:()=>void;onContinue:()=>void;adjustment:ReactNode;onExit:()=>void;onBack:()=>void;task?:Task<GeneratedImage>;onQuery:()=>void;onCancel:()=>void;canContinue:boolean}){
 const [zoomed,setZoomed]=useState(false);
 return <StaticLayout zoomed={zoomed} page={3} title="理想中的生活，你好" body={<><p>你所描绘的世界，正在眼前慢慢成形。</p><p>现在，走进它，遇见那个理想中的自己。</p></>} onExit={onExit}>
  <GeneratedImageView task={task} onRefresh={onQuery} expanded={zoomed}/><div className="ideal-static-actions"><button className="static-pill" onClick={onRegenerate}><svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M24 12a10 10 0 1 0-1 8M24 4v8h-8"/></svg>重新生成</button><button className="static-pill" onClick={onAdjust}><svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="M2 7h24M2 14h24M2 21h24M10 3v8M19 10v8M12 17v8"/></svg>我想调整</button><button className="static-pill" onClick={onContinue} disabled={!canContinue}>继续探索<StaticArrow/></button></div>
  <div className="ideal-static-secondary"><button className="static-note" onClick={onBack}>返回描述</button><button className="static-note" onClick={()=>setZoomed(!zoomed)}>{zoomed?'还原视图':'查看细节'}</button></div><div className="ideal-static-note static-note"><TaskFeedback task={task} onQuery={onQuery} onCancel={onCancel}>{task?.result?'本次输入生成的理想世界 · 图片仅供当前体验查看':'静态场景浏览 · 尚未请求 AI'}</TaskFeedback></div>{adjustment&&<div className="ideal-static-adjustment">{adjustment}</div>}
 </StaticLayout>
}
