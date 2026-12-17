(function(){'use strict';var KEY='ms_units';function load(){try{var v=localStorage.getItem(KEY);return(v==='si'||v==='imp')?v:null}catch(e){return null}}
function save(v){try{localStorage.setItem(KEY,v)}catch(e){}}
var IMP_TXT=/^(imperial|imp|us|usc|us customary|ip|in|inch|inches|ft|lbf|psi|°f|f)$/i;var SI_TXT=/^(si|metric|mm|cm|m|°c|c|k|n|kn|n·m|nm|pa|kpa|mpa|gpa|bar|kg|j|kj|w|kw|l\/min|l\/s|m\/s)$/i;var IMP_SEL=['[data-system="imp" i]','[data-system="imperial" i]','[data-unit="imp" i]','[data-unit="imperial" i]','[data-unit="ip" i]','[data-units="imp" i]','[data-units="imperial" i]','[data-units="ip" i]','[data-value="imp" i]','[data-value="imperial" i]','[data-u="imp" i]','[data-u="imperial" i]','#unit-imp','#btn-imp','[data-unit="in" i]','[data-unit="inch" i]','[data-unit="lbf" i]','[data-unit="ft" i]','[data-unit="psi" i]'];var SI_SEL=['[data-system="si" i]','[data-system="metric" i]','[data-unit="si" i]','[data-unit="metric" i]','[data-units="si" i]','[data-units="metric" i]','[data-value="si" i]','[data-value="metric" i]','[data-u="si" i]','[data-u="metric" i]','#unit-si','#btn-si','[data-unit="mm" i]','[data-unit="n" i]'];function txt(el){return(el.textContent||'').replace(/\s+/g,' ').trim()}
function first(sels){for(var i=0;i<sels.length;i++){var e=null;try{e=document.querySelector(sels[i])}catch(err){}
if(e)return e}
return null}
function isActive(el){return!!el&&(el.classList.contains('active')||el.getAttribute('aria-pressed')==='true'||el.getAttribute('aria-checked')==='true'||el.classList.contains('selected'))}
function findControls(){var imp=first(IMP_SEL),si=first(SI_SEL);if(imp&&si&&imp!==si)return{kind:'pair',si:si,imp:imp};var boxes=document.querySelectorAll('#unit-tabs,#units-tabs,#unit-toggle,#btn-units,#unit-system-tabs,'+'.unit-toggle,.unit-tabs,.cvs-unit-seg');for(var b=0;b<boxes.length;b++){var kids=boxes[b].querySelectorAll('button,.pill,label,[role="radio"]');var sHit=null,iHit=null;for(var k=0;k<kids.length;k++){var t=txt(kids[k]);if(!iHit&&IMP_TXT.test(t))iHit=kids[k];if(!sHit&&SI_TXT.test(t))sHit=kids[k]}
if(sHit&&iHit)return{kind:'pair',si:sHit,imp:iHit};if(!kids.length&&(boxes[b].tagName==='BUTTON'||boxes[b].tagName==='A')){return{kind:'flip',el:boxes[b]}}
if(kids.length===1)return{kind:'flip',el:kids[0]}}
return null}
function currentSystem(c){if(c.kind==='pair'){if(isActive(c.imp))return'imp';if(isActive(c.si))return'si';return'si'}
return IMP_TXT.test(txt(c.el))?'imp':'si'}
function activate(el){var o={bubbles:!0,cancelable:!0,composed:!0,view:window,buttons:1,pointerId:1,pointerType:'mouse',isPrimary:!0};var P=window.PointerEvent||window.MouseEvent,M=window.MouseEvent;try{el.dispatchEvent(new P('pointerdown',o))}catch(e){}
try{el.dispatchEvent(new M('mousedown',o))}catch(e){}
try{el.dispatchEvent(new M('mouseup',o))}catch(e){}
try{el.dispatchEvent(new M('click',o))}catch(e){}}
function slug(){var m=location.pathname.match(/\/tools\/([a-z0-9-]+)\//);return m?m[1]:location.pathname}
var US_TZ=/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Adak|Yakutat|Metlakatla|Menominee|Indiana\/|Kentucky\/|North_Dakota\/)|Pacific\/Honolulu)/;function tzRegion(){try{var z=Intl.DateTimeFormat().resolvedOptions().timeZone||'';return US_TZ.test(z)?'us':'other'}catch(e){return'unknown'}}
function restoreReported(){try{return sessionStorage.getItem(KEY+'_r')==='1'}catch(e){return!1}}
function markRestoreReported(){try{sessionStorage.setItem(KEY+'_r','1')}catch(e){}}
function report(to,trigger){if(typeof window.gtag!=='function')return;if(trigger==='restore'){if(restoreReported())return;markRestoreReported()}
var sys=(to==='imp')?'imp':'si';try{window.gtag('event','unit_'+sys+'_'+trigger,{to_system:(to==='imp')?'imperial':'si',tool_slug:slug(),trigger:trigger,tz_region:tzRegion()})}catch(e){}}
function init(){var c=findControls();if(!c)return;var targets=(c.kind==='pair')?[c.si,c.imp]:[c.el];document.addEventListener('click',function(ev){for(var i=0;i<targets.length;i++){if(targets[i]===ev.target||targets[i].contains(ev.target)){setTimeout(function(){var now=currentSystem(c);save(now);report(now,'click')},0);return}}},!0);if((location.hash||'').indexOf('#c=')===0)return;var want=load();if(!want)return;if(want===currentSystem(c))return;var target=(c.kind==='pair')?(want==='imp'?c.imp:c.si):c.el;if(!target)return;activate(target);setTimeout(function(){if(currentSystem(c)===want)report(want,'restore');},60)}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',function(){setTimeout(init,0)})}else{setTimeout(init,0)}})()
;