import {useState} from 'react';
import {StaticLayout,StaticArrow} from './StaticLayout';
import {GeneratedImageView,TaskFeedback} from '../AIComponents';
import type {GeneratedImage} from '../api';
import type {Task} from '../ai-session';
export function Page05Evolution({onContinue,onExit,task,original,onQuery,onOriginalRefresh,onCancel,canContinue}:{onContinue:()=>void;onExit:()=>void;task?:Task<GeneratedImage>;original?:Task<GeneratedImage>;onQuery:()=>void;onOriginalRefresh:()=>void;onCancel:()=>void;canContinue:boolean}){
 const [position,setPosition]=useState(1),showOriginal=position===0;
 return <StaticLayout page={5} title="生活不止由想象书写" body={<p>那些微不足道的习惯，悄然改变着理想的轨迹。<br/>而日复一日的选择，塑造了我们真正的模样。</p>} onExit={onExit}>
 <GeneratedImageView task={showOriginal?original:task} onRefresh={showOriginal?onOriginalRefresh:onQuery}/>
 <div className="evolution-static-player"><button aria-label={showOriginal?'查看融合结果':'查看理想原图'} aria-pressed={showOriginal} disabled={!task?.result} onClick={()=>setPosition(showOriginal?1:0)}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 12h12M9 8l-4 4 4 4M15 8l4 4-4 4" fill="none" stroke="currentColor"/></svg></button><input type="range" min="0" max="1" step="1" value={position} disabled={!task?.result} onChange={e=>setPosition(Number(e.target.value))} aria-label="原图与融合图对比"/><span className="ai-compare-caption">{showOriginal?'理想原图':'融合现实细节'}</span></div>
 <div className="evolution-static-note static-note"><TaskFeedback task={task} onQuery={onQuery} onCancel={onCancel}>{task?.result?'基于第三页真实原图编辑 · 可切换比较':'静态场景浏览 · 尚未请求图像编辑'}</TaskFeedback></div><button className="evolution-static-next static-pill" onClick={onContinue} disabled={!canContinue}>再次与自己相遇<StaticArrow/></button>
 </StaticLayout>;
}
