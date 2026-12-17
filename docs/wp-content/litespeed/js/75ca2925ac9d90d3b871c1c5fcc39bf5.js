(function(){'use strict';var DELAY_MS=10000;var watched=[];function closerFor(el){var key=(String(el.className)+' '+el.id).toLowerCase();if(!/hint|toast|tip-/.test(key))return null;if(/close|dismiss/.test(key))return null;if(el.hasAttribute('data-no-autodismiss'))return null;var cands=el.querySelectorAll('button, [role="button"], a');for(var i=0;i<cands.length;i++){var b=cands[i];var bk=(String(b.className)+' '+b.id+' '+(b.getAttribute('aria-label')||'')+' '+(b.title||'')).toLowerCase();if(/close|dismiss/.test(bk))return b}
return null}
function visible(el){if(!el||!el.isConnected)return!1;var cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden'&&cs.opacity!=='0'&&el.offsetParent!==null}
function dismiss(rec){if(rec.done)return;rec.done=!0;if(rec.timer){clearTimeout(rec.timer);rec.timer=null}
if(!visible(rec.el))return;var el=rec.el;el.style.transition='opacity .28s ease, transform .28s ease';el.style.opacity='0';el.style.transform='translateY(-4px)';el.style.pointerEvents='none';setTimeout(function(){el.style.display='none'},300)}
function dismissAll(){for(var i=0;i<watched.length;i++)dismiss(watched[i]);}
function onInteract(e){if(e&&e.isTrusted===!1)return;if(e&&e.target&&e.target.closest){for(var i=0;i<watched.length;i++){if(!watched[i].done&&watched[i].el.contains(e.target))return}}
dismissAll()}
function arm(){var all=document.querySelectorAll('[class*="hint"], [id*="hint"], [class*="toast"], [id*="toast"]');for(var i=0;i<all.length;i++){var el=all[i];if(el._autoDismiss)continue;var btn=closerFor(el);if(!btn||!visible(el))continue;el._autoDismiss=!0;var rec={el:el,btn:btn,done:!1,timer:null};rec.timer=setTimeout((function(r){return function(){dismiss(r)}})(rec),DELAY_MS);watched.push(rec)}
if(!watched.length)return;document.addEventListener('pointerdown',onInteract,!0);document.addEventListener('keydown',onInteract,!0);document.addEventListener('change',onInteract,!0);document.addEventListener('input',onInteract,!0)}
function boot(){arm();setTimeout(arm,700)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();window.HintAutoDismiss={arm:arm,dismissAll:dismissAll,DELAY_MS:DELAY_MS}})()
;