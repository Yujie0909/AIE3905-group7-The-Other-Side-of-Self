import type {Authorization,GeneratedImage,GeneratedReflection} from './api';
import {createSession,habits,type ExperienceSession} from './session.ts';
export type TaskState='pending'|'unknown'|'failed'|'complete'|'skipped';
export type Task<T>={requestId:string;state:TaskState;error?:string;canRetry?:boolean;diagnostic?:{code?:string;phase?:string;executionExpired?:boolean};result?:T};
export interface AIExperience {auth:Authorization|null;world?:Task<GeneratedImage>;edit?:Task<GeneratedImage>;reflection?:Task<GeneratedReflection>;idealInput:string;realityInput:string;share?:{submissionId:string;text:string;state:'pending'|'unknown'|'saved';status?:'pending'|'published'|'hidden'};keywords:string[];furthest:number;staticBrowse:boolean}
export interface Experience {session:ExperienceSession;ai:AIExperience}
export const emptyAI=():AIExperience=>({auth:null,idealInput:'',realityInput:'',keywords:[],furthest:1,staticBrowse:false});
const KEY='flow-experience-tab-v1';
export function saveExperience(value:Experience,storage:Pick<Storage,'setItem'|'removeItem'>=sessionStorage){try{if(value.ai.auth&&value.ai.auth.expiresAt>Date.now())storage.setItem(KEY,JSON.stringify(value));else storage.removeItem(KEY)}catch{/* no durable browser storage is required to keep the app usable */}}
export function clearExperience(storage:Pick<Storage,'removeItem'>=sessionStorage){try{storage.removeItem(KEY)}catch{}}
export function restoreExperience(storage:Pick<Storage,'getItem'|'removeItem'>=sessionStorage):Experience{
 try{const raw=storage.getItem(KEY);if(raw&&raw.length<=90000){const v=JSON.parse(raw) as Experience;const auth=v.ai?.auth;if(auth&&typeof auth.token==='string'&&auth.token.length<1500&&typeof auth.sessionId==='string'&&Number.isSafeInteger(auth.expiresAt)&&auth.expiresAt>Date.now()&&auth.expiresAt<=Date.now()+86410000&&v.session?.sessionId===auth.sessionId&&[1,2,3,4,5,6,7].includes(v.session.currentPage)&&typeof v.session.idealRawText==='string'&&Array.isArray(v.session.selectedHabitTopics)&&v.session.habitAnswers&&typeof v.ai.idealInput==='string'&&typeof v.ai.realityInput==='string'&&Array.isArray(v.ai.keywords)&&['dailyFreeText','reflectionText','approvedText','idealPrompt','idealWorldSummary'].every(k=>typeof (v.session as unknown as Record<string,unknown>)[k]==='string')&&v.session.selectedHabitTopics.every(t=>typeof t==='string'&&Object.hasOwn(habits,t))&&Object.values(v.session.habitAnswers).every(a=>Array.isArray(a)&&a.every(t=>typeof t==='string'))&&['world','edit','reflection'].every(k=>{const j=v.ai[k as 'world'|'edit'|'reflection'];return !j||typeof j.requestId==='string'&&/^[0-9a-f-]{36}$/i.test(j.requestId)&&['pending','unknown','failed','complete','skipped'].includes(j.state)})&&Number.isInteger(v.ai.furthest)&&v.ai.furthest>=1&&v.ai.furthest<=7){
   // Never restart a paid operation after reload. Only query the same durable task ID.
   for(const k of ['world','edit','reflection'] as const)if(v.ai[k]?.state==='pending')v.ai[k]!.state='unknown';
   if(v.ai.share?.state==='pending')v.ai.share.state='unknown';
   return v;
  }}
 }catch{}clearExperience(storage);return {session:createSession(),ai:emptyAI()};
}
export function realityInput(s:ExperienceSession){return [...s.selectedHabitTopics.map(topic=>`${topic}：${s.habitAnswers[topic]?.length?s.habitAnswers[topic].join('、'):'已选择此话题，未补充具体习惯'}`),s.dailyFreeText.trim()].filter(Boolean).join('\n')||'用户选择跳过日常习惯，未提供额外现实生活细节。'}
export function validReality(s:ExperienceSession){return realityInput(s).length<=4500&&s.selectedHabitTopics.every(t=>Object.hasOwn(habits,t))}
