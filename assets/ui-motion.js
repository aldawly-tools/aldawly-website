/* Aldawly UI motion — NumberFlow/Motion/React Bits ideas, vanilla & light. */
(function(){'use strict';
var reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduced)return;
/* ambient orbs (entry/home only, cheap) */
try{['#c40010','#ff7a45'].forEach(function(c,i){var o=document.createElement('div');o.className='uim-orb';o.style.cssText='width:260px;height:260px;background:'+c+';'+(i?'left:-90px;bottom:8%':'right:-90px;top:6%');document.body.appendChild(o);});}catch(e){}
/* scroll reveal */
var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('uim-in');io.unobserve(en.target);}});},{threshold:0,rootMargin:'0px 0px -4% 0px'}):null;
function reveal(root){(root||document).querySelectorAll('.scard,.tcard,.catCard,.bcard,.pcard,.secHead,section').forEach(function(el){if(el.classList.contains('uim-reveal'))return;el.classList.add('uim-reveal');if(io)io.observe(el);else el.classList.add('uim-in');});}
/* counters: only pure numbers already on page (counts), never prices */
function count(el){if(el.dataset.uimCounted)return;var t=(el.textContent||'').trim();if(!/^\d{2,5}$/.test(t))return;el.dataset.uimCounted='1';var end=+t,st=null;function step(ts){if(!st)st=ts;var p=Math.min(1,(ts-st)/1100);el.textContent=Math.round(end*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(step);}requestAnimationFrame(step);}
function counters(root){(root||document).querySelectorAll('.num,.count,[data-count]').forEach(count);}
/* 3D tilt, pointer-fine only; touch safe (no tilt while scrolling) */
var fine=matchMedia('(pointer:fine)').matches;
function tilt(root){if(!fine)return;(root||document).querySelectorAll('.scard,.tcard,.catCard,.bcard,.pcard').forEach(function(el){if(el.dataset.uimTilt)return;el.dataset.uimTilt='1';el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform='perspective(800px) rotateY('+(x*7)+'deg) rotateX('+(-y*7)+'deg) translateY(-3px)';});el.addEventListener('pointerleave',function(){el.style.transform='';});});}
/* magnetic buttons desktop */
function magnetic(root){if(!fine)return;(root||document).querySelectorAll('.btn.red,.btn.green').forEach(function(el){if(el.dataset.uimMag)return;el.dataset.uimMag='1';el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect();el.style.transform='translate('+((e.clientX-r.left-r.width/2)*.08)+'px,'+((e.clientY-r.top-r.height/2)*.14)+'px)';});el.addEventListener('pointerleave',function(){el.style.transform='';});});}
function init(){reveal();counters();tilt();magnetic();document.body.classList.add('uim-page-in');}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
/* SPA sections/products rendered later */
var mo=new MutationObserver(function(){reveal();counters();tilt();magnetic();});
mo.observe(document.documentElement,{childList:true,subtree:true});
setTimeout(function(){mo.disconnect();},30000);setTimeout(function(){document.querySelectorAll('.uim-reveal').forEach(function(el){el.classList.add('uim-in');});},2500);
/* route transition on hash change */
addEventListener('hashchange',function(){document.body.classList.remove('uim-page-in');void document.body.offsetWidth;document.body.classList.add('uim-page-in');setTimeout(init,60);});
})();
