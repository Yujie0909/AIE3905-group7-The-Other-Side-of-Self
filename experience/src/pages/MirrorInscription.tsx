import './mirror-inscription.css';
import {useArtworkRegion} from './useArtworkRegion';
export const mirrorLines=['不必等到一切如愿，','此刻的你，','已经走在属于自己的路上。'] as const;
/** The fragmented mirrors contain figures: keep their faces and edges free.
 * A quiet adjacent area relates the message to the mirror group without a card.
 * Optional response supports future variable copy; no generation is triggered here. */
export function MirrorInscription({message}:{message?:string}){
 const region=useArtworkRegion({x:1550,y:240,width:370,height:260}),length=(message?.length??mirrorLines.join('').length)>180?'long':(message?.length??0)>65?'medium':'short';
 const lines=message?message.split('\n'):mirrorLines;
 return <div ref={region.ref} style={region.style} className="reflection-static-message mirror-inscription" data-mirror-ready={region.style.visibility!=='hidden'} data-length={length}>
  <div className="mirror-message-scroll" tabIndex={0} role="region" aria-label="镜面寄语">
   {lines.map((line,i)=><p className="mirror-inscription-line" key={i}>{line}</p>)}
  </div>
 </div>;
}
