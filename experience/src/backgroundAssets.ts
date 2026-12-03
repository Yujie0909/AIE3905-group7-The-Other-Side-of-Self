import type {Page} from './session';
/** Approved clean artwork. Originals: experience/background/replacement-20261203/Page 1–7.png. */
export const backgroundAssets:Record<Page,{plate:string;artwork?:string}>={
 1:{plate:new URL('./assets/replacement-backgrounds/page01.webp',import.meta.url).href},
 2:{plate:new URL('./assets/replacement-backgrounds/page02.webp',import.meta.url).href},
 3:{plate:new URL('./assets/replacement-backgrounds/page03.webp',import.meta.url).href},
 4:{plate:new URL('./assets/replacement-backgrounds/page04.webp',import.meta.url).href},
 5:{plate:new URL('./assets/replacement-backgrounds/page05.webp',import.meta.url).href},
 6:{plate:new URL('./assets/replacement-backgrounds/page06.webp',import.meta.url).href},
 7:{plate:new URL('./assets/replacement-backgrounds/page07.webp',import.meta.url).href},
};
