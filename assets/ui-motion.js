/* Aldawly UI motion v2 — visible on mobile: bg, counters, touch tilt, reveal. Vanilla. */
(function(){'use strict';
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduced)return;
try{if(!document.querySelector('.uim-bg')){var bg=document.createElement('div');bg.className='uim-bg';bg.setAttribute('aria-hidden','true');document.body.insertBefore(bg,document.body.firstChild);}}catch(e){}
var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('uim-in');io.unobserve(en.target);}});},{threshold:0,rootMargin:'0px 0px -4% 0px'}):null;
function reveal(){document.querySelectorAll('.scard,.tcard,.catCard,.bcard,.pcard,.secHead').forEach(function(el){if(el.classList.contains('uim-reveal'))return;el.classList.add('uim-reveal');if(io)io.observe(el);else el.classList.add('uim-in');});}
function countTo(el,end,suffix){if(el.dataset.uimCounted)return;el.dataset.uimCounted='1';var st=null;function step(ts){if(!st)st=ts;var p=Math.min(1,(ts-st)/1400);el.textContent=Math.round(end*(1-Math.pow(1-p,3)))+(suffix||'');if(p<1)requestAnimationFrame(step);}requestAnimationFrame(step);}
function stats(){var app=document.getElementById('app');if(!app||document.querySelector('.uim-stats'))return;
 var route=(location.hash||'').replace('#','')||'/';if(route!=='/'&&route!=='')return;
 var hero=app.querySelector('.heroLightWrap,.hero,.heroLightCard');if(!hero)return;
 var s=document.createElement('div');s.className='uim-stats';
 s.innerHTML='<div><b data-n="250" data-s="+">0</b><span>منتج أصلي</span></div><div><b data-n="24">0</b><span>ماركة عالمية</span></div><div><b data-n="27">0</b><span>محافظة شحن</span></div>';
 (hero.closest('.heroLightWrap')||hero).insertAdjacentElement('afterend',s);
 s.querySelectorAll('b').forEach(function(b){countTo(b,+b.dataset.n,b.dataset.s||'');});}
function tilt(){document.querySelectorAll('.scard,.tcard,.catCard,.bcard,.pcard').forEach(function(el){if(el.dataset.uimTilt)return;el.dataset.uimTilt='1';
 function move(e){var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform='perspective(750px) rotateY('+(x*8)+'deg) rotateX('+(-y*8)+'deg) translateY(-3px) scale(1.015)';}
 function reset(){el.style.transform='';}
 el.addEventListener('pointermove',move);el.addEventListener('pointerdown',move);
 el.addEventListener('pointerup',reset);el.addEventListener('pointercancel',reset);el.addEventListener('pointerleave',reset);});}
function init(){reveal();stats();tilt();document.body.classList.add('uim-page-in');}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
var mo=new MutationObserver(function(){reveal();stats();tilt();});
mo.observe(document.documentElement,{childList:true,subtree:true});
setTimeout(function(){mo.disconnect();},60000);
setTimeout(function(){document.querySelectorAll('.uim-reveal').forEach(function(el){el.classList.add('uim-in');});},2600);
addEventListener('hashchange',function(){document.body.classList.remove('uim-page-in');void document.body.offsetWidth;document.body.classList.add('uim-page-in');setTimeout(init,80);});
})();
