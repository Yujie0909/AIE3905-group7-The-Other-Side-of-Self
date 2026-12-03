import {StaticLayout,StaticArrow} from './StaticLayout';
import {GeneratedImageView,TaskFeedback} from '../AIComponents';
import type {GeneratedImage} from '../api';
import type {Task} from '../ai-session';
export function Page05Evolution({onContinue,onExit,task,original,onQuery,onOriginalRefresh,onCancel,onBack,onSkip}:{onContinue:()=>void;onExit:()=>void;task?:Task<GeneratedImage>;original?:Task<GeneratedImage>;onQuery:()=>void;onOriginalRefresh:()=>void;onCancel:()=>void;canContinue:boolean;onBack:()=>void;onSkip:()=>void}){
 const complete=task?.state==='complete',fallback=!task?.result;
 return <StaticLayout page={5} title="生活不止由想象书写" body={<p>那些微不足道的习惯，悄然改变着理想的轨迹。<br/>而日复一日的选择，塑造了我们真正的模样。</p>} onExit={onExit}>
 <GeneratedImageView task={fallback?original:task} onRefresh={fallback?onOriginalRefresh:onQuery}/>
 <div className="evolution-static-note static-note"><TaskFeedback task={task} onQuery={onQuery} onCancel={onCancel}>{complete?'基于第三页真实原图编辑':'静态场景浏览 · 尚未完成现实细节融合'}</TaskFeedback></div>
 {!complete&&<div className="ai-edit-recovery"><p>{original?.result?'当前为理想原图，尚未完成现实细节融合。':'尚未取得融合图片，可继续完成体验。'}</p>{task&&task.state!=='pending'&&<button className="static-pill" onClick={onQuery}>重新检查生成结果</button>}<button className="static-pill" onClick={onBack}>返回上一页</button><button className="static-pill" onClick={onSkip}>跳过并继续</button></div>}
 <button className="evolution-static-next static-pill" onClick={complete?onContinue:onSkip}>再次与自己相遇<StaticArrow/></button>
 </StaticLayout>;
}
