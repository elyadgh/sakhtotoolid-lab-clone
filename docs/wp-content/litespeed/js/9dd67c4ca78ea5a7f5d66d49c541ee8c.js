(function(){'use strict';var PANEL_SEL='details.canvas-toggles, [data-display-memory]';var FIELD_SEL='input[type="checkbox"], input[type="range"], input[type="number"], select';function slug(){var m=location.pathname.match(/\/tools\/([a-z0-9-]+)\//);return m?m[1]:location.pathname}
var KEY='ms_disp_'+slug();function load(){try{var raw=localStorage.getItem(KEY);if(!raw)return null;var o=JSON.parse(raw);return(o&&typeof o==='object'&&!(o instanceof Array))?o:null}catch(e){return null}}
function store(o){try{var n=0,k;for(k in o)if(Object.prototype.hasOwnProperty.call(o,k))n++;if(n)localStorage.setItem(KEY,JSON.stringify(o));else localStorage.removeItem(KEY);}catch(e){}}
function panels(){return document.querySelectorAll(PANEL_SEL)}
function fieldKey(el){if(el.id)return'i:'+el.id;if(el.getAttribute('data-k'))return'k:'+el.getAttribute('data-k');return null}
function fields(){var out=[],ps=panels(),p,i,els,el,k;for(p=0;p<ps.length;p++){els=ps[p].querySelectorAll(FIELD_SEL);for(i=0;i<els.length;i++){el=els[i];k=fieldKey(el);if(!k)continue;out.push({k:k,el:el,bool:el.type==='checkbox'})}}
return out}
var ACTIVE_CLS=/(^|\s)(active|on|selected)(\s|$)/;function isOn(b){return ACTIVE_CLS.test(b.className||'')||b.getAttribute('aria-pressed')==='true'||b.getAttribute('aria-checked')==='true'}
function btnSig(b,i){if(b.id)return'#'+b.id;var d=b.attributes,ks=[],j,n;for(j=0;j<d.length;j++){n=d[j].name;if(n.indexOf('data-')===0)ks.push(n+'='+d[j].value);}
ks.sort();return ks.length?ks.join(';'):'@'+i}
function groups(){var cand=[],ps=panels(),p,h,hosts,host,bs,i,on;for(p=0;p<ps.length;p++){hosts=ps[p].querySelectorAll('[id]');for(h=0;h<hosts.length;h++){host=hosts[h];bs=host.querySelectorAll('button');if(bs.length<2)continue;on=0;for(i=0;i<bs.length;i++)if(isOn(bs[i]))on++;if(on!==1)continue;cand.push({k:'g:'+host.id,host:host,btns:bs})}}
var out=[],a,b,nested;for(a=0;a<cand.length;a++){nested=!1;for(b=0;b<cand.length;b++){if(a!==b&&cand[a].host!==cand[b].host&&cand[a].host.contains(cand[b].host)){nested=!0;break}}
if(!nested)out.push(cand[a]);}
return out}
function readAll(){var m={},fs=fields(),gs=groups(),i,g,b;for(i=0;i<fs.length;i++){m[fs[i].k]=fs[i].bool?(fs[i].el.checked?1:0):String(fs[i].el.value)}
for(g=0;g<gs.length;g++){for(b=0;b<gs[g].btns.length;b++){if(isOn(gs[g].btns[b])){m[gs[g].k]=btnSig(gs[g].btns[b],b);break}}}
return m}
function fire(el){try{el.dispatchEvent(new Event('input',{bubbles:!0}))}catch(e){}
try{el.dispatchEvent(new Event('change',{bubbles:!0}))}catch(e){}}
function applyField(f,v){var want;if(f.bool){want=!!(+v);if(f.el.checked===want)return!0;f.el.checked=want;fire(f.el);return f.el.checked===want}
if(String(f.el.value)===String(v))return!0;f.el.value=String(v);if(String(f.el.value)!==String(v))return!0;fire(f.el);return!0}
function applyGroup(G,sig){var i;for(i=0;i<G.btns.length;i++){if(btnSig(G.btns[i],i)!==sig)continue;if(isOn(G.btns[i]))return!0;try{G.btns[i].click()}catch(e){}
return isOn(G.btns[i])}
return!0}
var baseline=null;var target=null;function has(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
function snapshot(){if(target)return;if(!baseline)return;var now=readAll(),diff={},k;for(k in now){if(!has(now,k))continue;if(!has(baseline,k)||String(now[k])!==String(baseline[k]))diff[k]=now[k]}
store(diff)}
function mismatches(){var fs=fields(),gs=groups(),byKey={},out=[],i,k,t,want,cur,b;for(i=0;i<fs.length;i++)byKey[fs[i].k]=fs[i];for(i=0;i<gs.length;i++)byKey[gs[i].k]=gs[i];for(k in target){if(!has(target,k))continue;t=byKey[k];if(!t)continue;want=target[k];if(k.charAt(0)==='g'){cur=null;for(b=0;b<t.btns.length;b++)if(isOn(t.btns[b])){cur=btnSig(t.btns[b],b);break}}else{cur=t.bool?(t.el.checked?1:0):String(t.el.value)}
if(String(cur)!==String(want))out.push({k:k,t:t,want:want})}
return out}
function tryRestore(){if(!target)return;var r,ms,i;for(r=0;r<6;r++){ms=mismatches();if(!ms.length)return;for(i=0;i<ms.length;i++){if(ms[i].k.charAt(0)==='g')applyGroup(ms[i].t,ms[i].want);else applyField(ms[i].t,ms[i].want)}}}
function debounce(fn,ms){var t=null;return function(){clearTimeout(t);t=setTimeout(fn,ms)}}
function inPanel(node){if(!node||!node.closest)return!1;try{return!!node.closest(PANEL_SEL)}catch(e){return!1}}
function wire(){var soon=debounce(snapshot,60);function onEdit(ev){if(inPanel(ev.target))soon();}
document.addEventListener('change',onEdit,!0);document.addEventListener('input',onEdit,!0);document.addEventListener('click',onEdit,!0);var later=debounce(snapshot,300);document.addEventListener('keyup',later,!0);document.addEventListener('visibilitychange',function(){if(document.hidden)snapshot();});window.addEventListener('pagehide',snapshot)}
function init(){if(!panels().length)return;baseline=readAll();wire();if((location.hash||'').indexOf('#c=')===0)return;var want=load();if(!want)return;target={};var k;for(k in baseline)if(has(baseline,k))target[k]=baseline[k];for(k in want)if(has(want,k))target[k]=want[k];tryRestore();setTimeout(tryRestore,200);function giveUp(){target=null}
var deadline=setTimeout(giveUp,1600);if(document.readyState!=='complete'){window.addEventListener('load',function(){setTimeout(tryRestore,0);clearTimeout(deadline);deadline=setTimeout(giveUp,400)})}
function yieldToUser(){target=null}
document.addEventListener('pointerdown',yieldToUser,{capture:!0,once:!0});document.addEventListener('touchstart',yieldToUser,{capture:!0,once:!0});document.addEventListener('keydown',yieldToUser,{capture:!0,once:!0})}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',function(){setTimeout(init,0)})}else{setTimeout(init,0)}
window.msDisplayMemory={save:function(){target=null;snapshot()},clear:function(){try{localStorage.removeItem(KEY)}catch(e){}},key:KEY}})()
;