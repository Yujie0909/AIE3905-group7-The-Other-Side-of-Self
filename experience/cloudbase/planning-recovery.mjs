import {validateResult} from '../shared/contracts.ts';
export function parseModelJSON(content){if(typeof content!=='string')throw Error('Invalid JSON');const text=content.trim().replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i,'$1');return JSON.parse(text)}
export function completePlan(value,ideal,normalize){
 const v=normalize(value);if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid plan');
 const facts=ideal.match(/[\s\S]{1,300}/gu)||[];
 const out={environment:'',role:'',activities:[],emotions:[],lifestyle:'',visualElements:[],artisticAdditions:[],uncertainties:[],questions:[],...v};
 if(out.explicitFacts==null)out.explicitFacts=facts.slice(0,12);
 const visual=v.visual??{};if(!visual||typeof visual!=='object'||Array.isArray(visual))throw Error('Invalid visual');
 out.visual=Object.fromEntries(['subject','composition','environment','objects','lighting','colors','time','spatialRelations','mood'].map(k=>[k,visual[k]??'']));return validateResult('ideal',out);
}
export function fallbackPlan(ideal,normalize){return {...completePlan({prompt:ideal,explicitFacts:ideal.match(/[\s\S]{1,300}/gu)||[],visual:{subject:ideal.slice(0,1000)}},ideal,normalize),planningFallback:true}}
export const recoverablePlanning=e=>['invalid_model_schema','invalid_model_json','provider_outcome_unknown','provider_rate_limited'].includes(e?.code);
