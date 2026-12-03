import {createHash} from 'node:crypto';
import {fail} from './errors.mjs';
export const hash=v=>createHash('sha256').update(v).digest('hex');
const stop=new Set(['我们','自己','可以','希望','一个','这个','那个','但是','因为','所以','已经','没有','一些','生活','感到','此刻','今天','觉得']);
export function previewReflection(value){
 if(typeof value!=='string'||!value.trim()||[...value].length>500)fail(400,'invalid_reflection');
 const text=value.normalize('NFKC').trim();if([...text].length>500)fail(400,'invalid_reflection');
 if(/[\d@<>]|https?:|(?:姓名|住址|地址|电话|微信|QQ|身份证|账号|先生|女士|我叫|我的名字)|(?:杀人|色情|强奸|自杀|去死)/iu.test(text))fail(422,'private_or_unsafe_content');
 const words=[...new Intl.Segmenter('zh',{granularity:'word'}).segment(text)].filter(s=>s.isWordLike).map(s=>s.segment).filter(w=>/^[\p{Script=Han}]{2,4}$/u.test(w)&&!stop.has(w));
 const keywords=[...new Set(words)].slice(0,12);if(!keywords.length)fail(422,'no_public_keywords');
 // Local filters cannot reliably identify all names, private details or abusive
 // semantics. New paragraphs remain pending until server-side human review.
 return {text,keywords,status:'pending',hash:hash(JSON.stringify({text,keywords}))};
}
