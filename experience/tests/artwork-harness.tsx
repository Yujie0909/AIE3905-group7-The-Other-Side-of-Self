// Browser-only presentation fixture; never imported by the production entry.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {MirrorInscription,mirrorLines} from '../src/pages/MirrorInscription';
import {backgroundAssets} from '../src/backgroundAssets';
import '../src/styles.css';
import '../src/pages/static-pages.css';
import '../src/pages/text-system.css';
import '../src/pages/final-scenes.css';
import '../src/pages/responsive-scenes.css';
import '../src/pages/artwork-adaptation.css';
const kind=new URLSearchParams(location.search).get('length');
const phrase='允许自己慢慢前行，珍惜此刻的感受，也为尚未到来的可能保留空间。';
const message=kind==='long'?phrase.repeat(20):kind==='medium'?phrase.repeat(3):mirrorLines.join('\n');
createRoot(document.getElementById('root')!).render(<main className="static-stage static-page-06" data-background-ready="true"><img className="static-environment" src={backgroundAssets[6].plate} alt=""/><div className="scene-ui-overlay"><MirrorInscription message={message}/></div></main>);
