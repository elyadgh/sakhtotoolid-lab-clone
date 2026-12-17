(function(){'use strict';var C=window.TCCORE,D=window.TCDRAW,LRN=window.TCLEARN;if(!C||!D)
return;var PI=Math.PI,TAU=2*PI;function $(id){return document.getElementById(id)}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var FONT="'Segoe UI', system-ui, sans-serif";var ENG_KEYS=['fuel','disp','ncyl','cr','ron','rpmIdle','rpmMax','rpmNv','nvPeak','d2','dt','jRef','aT','aWg','ctrl','pSet','icEff','bov'];var st={mode:'simulate',preset:'p14',units:'si',pane:'map',view:'2d',turbo:!0,ic:!0,thr:1,rpm:3000,scale:1,alt:0,tAmb:298.15,timeScale:1,show:{flow:!0,temp:!0,labels:!0,gauges:!0,tri:!0,grid:!0,na:!0}};var DEFAULT_PRESET='p14';function applyPreset(key){var p=C.PRESETS[key];if(!p)
return;ENG_KEYS.forEach(function(k){st[k]=p[k]});st.preset=key;st.icSave=p.icEff;st.ic=p.icEff>0;st.rpm=clamp(Math.round((p.rpmIdle+(p.rpmMax-p.rpmIdle)*0.4)/50)*50,p.rpmIdle,p.rpmMax)}
applyPreset(DEFAULT_PRESET);var playing=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);var cfg=null,cfgKey='',S=null,op=null,opNA=null;function buildCfg(){var key=ENG_KEYS.concat(['turbo','ic','scale','alt','tAmb']).map(function(k){return st[k]}).join('|');if(key===cfgKey&&cfg)
return cfg;var o={};ENG_KEYS.forEach(function(k){o[k]=st[k]});o.icEff=st.ic?st.icEff:0;o.turbo=st.turbo;o.scale=st.scale;o.alt=st.alt;o.tAmb=st.tAmb;cfg=C.build(o);cfgKey=key;cache={};effJob=null;if(!S)
S=C.initState(cfg,inp());else S.w=clamp(S.w,cfg.wMin,cfg.wMax);return cfg}
function inp(){return{N:st.rpm,thr:st.thr}}
function imp(){return st.units==='imp'}
function nf(v,d){if(!isFinite(v))
return'—';if(Math.abs(v)<0.5*Math.pow(10,-d))
v=0;return v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})}
function fPg(pa){return imp()?nf(pa/1e5*14.5038,1)+' psi':nf(pa/1e5,2)+' bar'}
function fPa(pa){return imp()?nf(pa/1e5*14.5038,1)+' psia':nf(pa/1e5,2)+' bar abs'}
function fT(K){return nf(C.tempOut(K,imp()),0)+(imp()?' °F':' °C')}
function fPow(W){return imp()?nf(W/1000*1.34102,W<10000?1:0)+' hp':nf(W/1000,W<10000?1:0)+' kW'}
function fTq(Nm){return imp()?nf(Nm*0.737562,0)+' lbf·ft':nf(Nm,0)+' N·m'}
function fFlow(kg){return imp()?nf(kg*132.277,1)+' lb/min':nf(kg,3)+' kg/s'}
function fBsfc(g){if(!isFinite(g))
return'—';return imp()?nf(g*0.0016440,3)+' lb/hp·h':nf(g,0)+' g/kWh'}
function fDisp(L){return imp()?nf(L*61.0237,0)+' in³':nf(L,1)+' L'}
function fMep(pa){return imp()?nf(pa/1e5*14.5038,0)+' psi':nf(pa/1e5,2)+' bar'}
function pct(v,d){return isFinite(v)?nf(v*100,d==null?1:d)+' %':'—'}
var PARAMS={thr:{host:'param-main',label:'Pedal',hint:'throttle (petrol) · fuel (diesel)',kind:'pct',step:0.01,dec:0,min:0.03,max:1},rpm:{host:'param-main',label:'Engine speed',hint:'held by the dynamometer',kind:null,step:50,dec:0,u:'rpm'},pSet:{host:'param-main',label:'Boost set point',hint:'held by the wastegate or VGT',kind:'pg',step:0.05,dec:2,min:0.2,max:3.0},timeScale:{host:'param-main',label:'Time scale',hint:'1 = real time; slow it to watch the spool',kind:null,step:0.05,dec:2,u:'×',min:0.1,max:1},scale:{host:'param-turbo',label:'Turbo size',hint:'wheels ×, inertia ×⁵',kind:null,step:0.01,dec:2,u:'×',min:0.7,max:1.4},icEff:{host:'param-turbo',label:'Intercooler effectiveness',hint:'ε',kind:'pct',step:0.01,dec:0,min:0.3,max:0.95},disp:{host:'param-engine',label:'Displacement',hint:'all cylinders',kind:'disp',step:0.1,dec:1,min:0.6,max:16},cr:{host:'param-engine',label:'Compression ratio',hint:'',kind:null,step:0.1,dec:1,u:': 1',min:7,max:22},ron:{host:'param-engine',label:'Fuel octane (RON)',hint:'petrol only',kind:null,step:1,dec:0,u:'RON',min:87,max:102},alt:{host:'param-air',label:'Altitude',hint:'standard atmosphere',kind:'alt',step:50,dec:0,min:0,max:4000},tAmb:{host:'param-air',label:'Air temperature',hint:'at the air filter',kind:'temp',step:1,dec:0,min:253.15,max:318.15}};function lim(k){var p=PARAMS[k];if(k==='rpm')
return[st.rpmIdle,st.rpmMax];return[p.min,p.max]}
function toDisp(k,v){var p=PARAMS[k];if(p.kind==='pct')
return v*100;if(p.kind==='temp')
return C.tempOut(v,imp());if(p.kind==='pg')
return imp()?v*14.5038:v;if(p.kind==='disp')
return imp()?v*61.0237:v;if(p.kind==='alt')
return imp()?v*3.28084:v;return v}
function fromDisp(k,v){var p=PARAMS[k];if(p.kind==='pct')
return v/100;if(p.kind==='temp')
return C.tempIn(v,imp());if(p.kind==='pg')
return imp()?v/14.5038:v;if(p.kind==='disp')
return imp()?v/61.0237:v;if(p.kind==='alt')
return imp()?v/3.28084:v;return v}
function unitOf(k){var p=PARAMS[k];if(p.kind==='pct')
return'%';if(p.kind==='temp')
return imp()?'°F':'°C';if(p.kind==='pg')
return imp()?'psi':'bar';if(p.kind==='disp')
return imp()?'in³':'L';if(p.kind==='alt')
return imp()?'ft':'m';return p.u}
function decOf(k){var p=PARAMS[k];if(imp()&&p.kind==='pg')
return 1;if(imp()&&p.kind==='disp')
return 0;return p.dec}
function stepOf(k){var p=PARAMS[k];if(p.kind==='pct')
return 1;if(imp()&&p.kind==='pg')
return 0.5;if(imp()&&p.kind==='disp')
return 5;if(imp()&&p.kind==='alt')
return 100;return p.step}
function plain(s){return s.replace(/<[^>]+>/g,'')}
function buildParams(){Object.keys(PARAMS).forEach(function(k){var p=PARAMS[k],host=$(p.host);if(!host)
return;var d=document.createElement('div');d.className='param';d.dataset.k=k;d.innerHTML='<label for="in-'+k+'">'+p.label+' <span class="p-unit" id="un-'+k+'"></span>'+(p.hint?' <span class="p-hint">'+p.hint+'</span>':'')+'</label>'+'<div class="p-row"><input type="range" id="sl-'+k+'" class="sim-slider" aria-label="'+plain(p.label)+'">'+'<div class="stepper-wrap"><button class="stepper-btn" type="button" data-param="'+k+'" data-dir="-1" aria-label="Decrease '+plain(p.label)+'">&minus;</button>'+'<input class="stepper-input" type="number" id="in-'+k+'" step="any" inputmode="decimal" aria-label="'+plain(p.label)+'">'+'<button class="stepper-btn" type="button" data-param="'+k+'" data-dir="1" aria-label="Increase '+plain(p.label)+'">+</button></div></div>';host.appendChild(d);var sl=$('sl-'+k),inp2=$('in-'+k);sl.addEventListener('input',function(){setParam(k,fromDisp(k,parseFloat(sl.value)))});inp2.addEventListener('change',function(){var v=parseFloat(inp2.value);if(isFinite(v))
setParam(k,fromDisp(k,v));else syncParam(k)})});document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.stepper-btn');if(!b||!PARAMS[b.dataset.param])
return;var k=b.dataset.param;setParam(k,fromDisp(k,toDisp(k,st[k])+(+b.dataset.dir)*stepOf(k)))})}
function syncParam(k){var sl=$('sl-'+k),inp2=$('in-'+k),un=$('un-'+k);if(!sl)
return;var L=lim(k),a=toDisp(k,L[0]),b=toDisp(k,L[1]);sl.min=Math.min(a,b);sl.max=Math.max(a,b);sl.step=stepOf(k);var v=toDisp(k,st[k]);sl.value=v;inp2.min=sl.min;inp2.max=sl.max;inp2.step=stepOf(k);inp2.value=nf(v,decOf(k)).replace(/,/g,'');if(un)
un.textContent=unitOf(k);sl.style.setProperty('--fill',clamp((v-sl.min)/((sl.max-sl.min)||1)*100,0,100)+'%');var row=sl.closest('.param');if(row)
row.style.display=(k==='ron'&&st.fuel!=='petrol')||(k==='icEff'&&!st.ic)||((k==='pSet')&&(!st.turbo||st.ctrl==='none'))?'none':''}
function syncAll(){Object.keys(PARAMS).forEach(syncParam)}
var FREE={thr:1,rpm:1,timeScale:1,alt:1,tAmb:1};function setParam(k,v){if(!isFinite(v))
return;var L=lim(k);v=clamp(v,L[0],L[1]);if(k==='rpm')
v=Math.round(v/10)*10;st[k]=v;if(!FREE[k]&&st.preset!=='custom'){st.preset='custom';$('preset-select').value='custom'}
buildCfg();syncAll();refresh()}
var cv=$('tc-canvas'),ctx=cv.getContext('2d'),card=cv.parentElement;var LW=1000,LH=640,DPR=1,wide=!0,diagramOpen=!1;var sysBox={x:0,y:0,w:560,h:640},dgBox={x:560,y:0,w:440,h:640};function layout(){var w=Math.max(280,Math.round(card.clientWidth||1000));wide=w>=760;if(wide){LW=w;LH=Math.round(clamp(w*0.56,480,680));var sw=Math.round(LW*0.56);sysBox={x:0,y:0,w:sw,h:LH};dgBox={x:sw,y:0,w:LW-sw,h:LH}}else{LW=w;var sh=Math.round(w*D.DH/D.DW)+30,dh=diagramOpen?Math.round(clamp(w*0.95,340,520)):0;LH=sh+dh;sysBox={x:0,y:0,w:LW,h:sh};dgBox={x:0,y:sh,w:LW,h:dh}}
DPR=Math.min(2,window.devicePixelRatio||1);var bw=Math.round(LW*DPR),bh=Math.round(LH*DPR);if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh}
cv.style.width=LW+'px';cv.style.height=LH+'px';$('btn-diagram').hidden=wide||st.view!=='2d';var pt=$('pane-toggle');pt.style.display=(!wide&&!diagramOpen)||st.view!=='2d'?'none':'';pt.style.left=(dgBox.x+10)+'px';pt.style.top=(cv.offsetTop+dgBox.y+10)+'px';pt.style.right='auto';needPaint=!0}
function sysXf(){var k=Math.min(sysBox.w/D.DW,sysBox.h/D.DH);return{k:k,ox:sysBox.x+(sysBox.w-D.DW*k)/2,oy:sysBox.y+(sysBox.h-D.DH*k)/2}}
var cache={},hist=[],trail=[],lastLag=null,spoolT0=null,effJob=null;function mapData(){if(!cache.map&&cfg.turbo)
cache.map=D.buildMap(C,cfg);return cache.map}
function wot(){if(!cache.wot){cache.wot=C.wotCurve(cfg,14);var nc=Object.assign({},cfg,{turbo:!1});cache.wotNA=cache.wot.map(function(o){return C.evalPoint(nc,{N:o.N,thr:1},0,0)});var pk={T:0,P:0};cache.wot.forEach(function(o){pk.T=Math.max(pk.T,o.T);pk.P=Math.max(pk.P,o.P)});cache.wotPeak=pk}
return cache.wot}
function effStep(budget){if(!cfg.turbo){if(!effJob)
effJob={ready:!0,turbo:[],na:[],progress:1,pMax:1,N:st.rpm,dispT:cfg.disp,dispNA:cfg.disp};return}
var t0=performance.now();if(!effJob){wot();var pT=cache.wotPeak.P,naPk=0;cache.wotNA.forEach(function(o){naPk=Math.max(naPk,o.P)});var dNA=cfg.disp*pT/Math.max(1,naPk),o2={};ENG_KEYS.forEach(function(k){o2[k]=st[k]});o2.disp=dNA;o2.turbo=!1;o2.alt=st.alt;o2.tAmb=st.tAmb;o2.icEff=0;var cNA=C.build(o2),N=clamp(2000,cfg.rpmIdle,cfg.rpmMax),topT=C.steady(cfg,{N:N,thr:1}).P;var Ps=[];for(var i=1;i<=9;i++)
Ps.push(topT*i/10);effJob={ready:!1,cNA:cNA,N:N,Ps:Ps,i:0,turbo:[],na:[],pMax:topT*1.02,dispT:cfg.disp,dispNA:dNA,progress:0}}
var J=effJob;while(!J.ready&&performance.now()-t0<budget){var P=J.Ps[J.i],a=C.pedalFor(cfg,J.N,P),b=C.pedalFor(J.cNA,J.N,P);J.turbo.push({P:P,bsfc:a.short?Infinity:a.op.bsfc});J.na.push({P:P,bsfc:b.short?Infinity:b.op.bsfc});J.i++;J.progress=J.i/J.Ps.length;if(J.i>=J.Ps.length){J.ready=!0;var k=1,sa=J.turbo[k],sb=J.na[k];if(isFinite(sa.bsfc)&&isFinite(sb.bsfc)){J.save=1-sa.bsfc/sb.bsfc;J.saveP=sa.P}
needPaint=!0}}}
var lastT=0,needPaint=!0,lastRO=0,visible=!0,simT=0,histT=0;var angW=0,crank=0,flowPhase={air:0,charge:0,exh:0,oil:0};var WHEEL_SLOW=2500,ENG_SLOW=40;function advance(dtReal){var dt=dtReal*st.timeScale,h=0.002,n=Math.max(1,Math.ceil(dt/h));for(var i=0;i<n;i++)
op=C.step(cfg,inp(),S,dt/n);simT+=dt;angW+=S.w/WHEEL_SLOW*dt;crank+=st.rpm/60*TAU/ENG_SLOW*dt;var rho1=op.p0/(287*op.T0),q1=op.mc/rho1,qx=op.mg*285*op.T3/Math.max(op.p3,1);flowPhase.air+=clamp(q1*350,4,120)*dtReal;flowPhase.charge+=clamp(op.ma/(op.pm/(287*op.T2c))*380,4,120)*dtReal;flowPhase.exh+=clamp(qx*260,6,150)*dtReal;flowPhase.oil+=(cfg.turbo?30:0)*dtReal;if(simT-histT>0.04){histT=simT;var na=C.naPoint(cfg,inp());hist.push({t:simT,boost:Math.max(0,op.boost),T:Math.max(0,op.T),rpmT:op.rpmT,Tna:Math.max(0,na.T)});if(hist.length>260)
hist.shift();if(op.comp){trail.push([op.comp.corr,op.PRc]);if(trail.length>70)
trail.shift();}
if(spoolT0!=null){if(!cache.spoolTarget)
cache.spoolTarget=C.steady(cfg,inp()).T;if(op.T>=0.9*cache.spoolTarget){lastLag=simT-spoolT0;spoolT0=null}else if(simT-spoolT0>12)
spoolT0=null}}
needPaint=!0}
function settle(){S=C.initState(cfg,inp());op=C.evalPoint(cfg,inp(),S.w,S.u)}
function drawCtx(){return{op:op,c:cfg,C:C,S:S,st:st,disp:st.show,angW:angW,crank:crank,flowPhase:flowPhase,time:simT,hi:tour.on?TOUR[tour.i].hi:null,wheelSlow:WHEEL_SLOW.toLocaleString('en-US'),engSlow:ENG_SLOW,fPg:fPg,fT:fT,fTq:fTq,fPow:fPow,fDisp:fDisp,units:{imp:imp()},fs:function(n){return n},wotTmax:cache.wotPeak?cache.wotPeak.T*1.1:null}}
function paint(){var X=sysXf(),dc=drawCtx();dc.fs=function(n){return Math.max(n,n*0.78/X.k)};ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,LW,LH);ctx.save();ctx.beginPath();ctx.rect(sysBox.x,sysBox.y,sysBox.w,sysBox.h);ctx.clip();ctx.setTransform(DPR*X.k,0,0,DPR*X.k,DPR*X.ox,DPR*X.oy);D.system(ctx,dc);if(tour.on){ctx.setTransform(DPR,0,0,DPR,0,0);drawTourCaption(ctx)}
ctx.restore();ctx.setTransform(DPR,0,0,DPR,0,0);if(dgBox.w>10&&dgBox.h>10){var data={hist:hist,trail:trail,lag:lastLag};if(st.pane==='map'){data.map=mapData();data.wot=cfg.turbo?wot():[]}
if(st.pane==='curves'){data.wot=wot();data.wotNA=cache.wotNA;data.wotPeak=cache.wotPeak}
if(st.pane==='spool'||st.pane==='curves')
wot();if(st.pane==='eff')
data.eff=effJob;dc.wotTmax=cache.wotPeak?cache.wotPeak.T*1.1:null;D.diagram(ctx,{x:dgBox.x+4,y:dgBox.y+4,w:dgBox.w-8,h:dgBox.h-8},st.pane,dc,data)}
needPaint=!1}
function frame(t){requestAnimationFrame(frame);var dt=lastT?clamp((t-lastT)/1000,0,0.05):0;lastT=t;if(tour.on)
tourStep(dt);if(playing&&st.mode==='simulate'&&visible)
advance(dt);if(st.mode!=='simulate')
return;if(st.pane==='eff'&&st.view==='2d'&&(!effJob||!effJob.ready)){effStep(8);needPaint=!0}
if(st.view==='3d'){if(S3D.eng&&visible)
S3D.eng.frame(host3d());}else if(st.view==='anat'){if(SA.fig&&visible)
SA.fig.frame(host3d());}else if(needPaint&&visible)
paint();if(t-lastRO>120){lastRO=t;readoutsLive()}}
function setText(id,v){var el=$(id);if(el&&el.textContent!==v)
el.textContent=v}
function readoutsLive(){if(!op)
return;var o=op,t=cfg.turbo;setText('ro-boost',t?fPg(o.boost)+(o.boostMan<o.boost-3000?' · manifold '+fPg(o.boostMan):''):'none (NA)');setText('ro-rpmt',t?nf(o.rpmT,0)+' rpm':'—');setText('ro-prc',t?nf(o.PRc,2)+' · '+pct(o.comp.eta,0):'—');setText('ro-prt',t&&o.turb?nf(o.PRt,2)+' · '+pct(o.turb.eta,0):'—');setText('ro-ctrl-lbl',cfg.ctrl==='vgt'?'VGT vane closure':cfg.ctrl==='none'?'Boost control':'Wastegate opening');setText('ro-ctrl',!t?'—':cfg.ctrl==='none'?'none (free-floating)':pct(o.u,0)+(o.speedLim||S.w>0.965*cfg.wMax?' · speed limit':''));setText('ro-t2',t?fT(o.T2)+' → '+fT(o.T2c):fT(o.T0));setText('ro-t3',fT(o.T3)+(o.enrich?' · enriched':''));setText('ro-wt',t?fPow(o.Wt)+' → '+fPow(o.Wc):'—');setText('ro-power',fPow(o.P)+' · '+fTq(o.T)+' at '+nf(o.N,0)+' rpm');var na=C.naPoint(cfg,inp());opNA=na;setText('ro-gain',t&&na.T>1?(o.T>=na.T?'+':'')+nf((o.T/na.T-1)*100,0)+' % torque':'—');setText('ro-bmep',fMep(o.bmep));setText('ro-pmep',fMep(o.pmep)+(o.pmep<0?' (gain)':' (loss)'));setText('ro-bsfc',fBsfc(o.bsfc));setText('ro-etab',pct(o.etaB));setText('ro-air',fFlow(o.ma)+' · λ '+nf(o.lam,2));setText('ro-knock',cfg.fuel==='diesel'?'no knock limit (diesel)':o.KI>1?'KNOCK · spark retarded '+nf(o.retard,0)+'°':nf((1-o.KI)*100,0)+' % margin');setText('ro-surge',!t?'—':o.surge?'SURGING':nf((o.comp.phi/C.COMP.phiS-1)*100,0)+' %'+(o.bovOpen>0.05?' · BOV open':''));var w=[];if(t&&o.surge)
w.push('The compressor is surging: too little flow for its pressure ratio. A blow-off valve would vent it.');if(t&&cfg.ctrl==='none'&&o.boost>1.4*cfg.pSet)
w.push('No boost control: the turbo is overboosting. A wastegate or VGT would hold the set point.');if(t&&S.w>0.99*cfg.wMax)
w.push('The turbo is at its speed limit (compressor tip Mach 1.45).');if(o.KI>1)
w.push('Knock: the end gas is auto-igniting. The ECU retards the spark '+nf(o.retard,0)+'°, which costs efficiency. Lower the boost or compression ratio, raise the octane or fit an intercooler.');if(o.enrich)
w.push('Exhaust over '+fT(cfg.F.tLim)+': the ECU is adding extra fuel (λ '+nf(o.lam,2)+') to protect the turbine — that fuel does no work.');var sw=$('sim-warn');var h=w.map(esc).join('<br>');if(sw.innerHTML!==h)
sw.innerHTML=h;sw.style.display=w.length?'':'none'}
function refresh(){if(!cfg)
buildCfg();if(!op)
op=C.evalPoint(cfg,inp(),S.w,S.u);$('share-units').value=st.units;$('share-ctrl').value=st.ctrl;$('share-turbo').value=st.turbo?'1':'0';syncPills();learningPanels();readoutsLive();needPaint=!0}
function learningPanels(){var o=op,c=cfg,d=function(v,n){return nf(v,n).replace(/,/g,'\\,')},eq='';if(c.turbo&&o.comp){eq+='<div class="eq-line">\\( U_2 = \\omega\\,\\dfrac{D_2}{2} = '+d(o.w,0)+'\\times'+d(c.D2/2,4)+' = '+d(o.comp.U,1)+'\\ \\mathrm{m/s},\\quad \\Delta h_0 = \\psi U_2^2 = '+d(o.comp.psi,3)+'\\times'+d(o.comp.U,1)+'^2 = '+d(o.comp.dh/1000,1)+'\\ \\mathrm{kJ/kg} \\)</div>';eq+='<div class="eq-line">\\( PR_c = \\left(1+\\dfrac{\\eta_c\\Delta h_0}{c_pT_1}\\right)^{3.5} = \\left(1+\\dfrac{'+d(o.comp.eta,3)+'\\times'+d(o.comp.dh,0)+'}{1004.7\\times'+d(o.T0,1)+'}\\right)^{3.5} = '+d(o.PRc,3)+' \\)</div>';eq+='<div class="eq-line">\\( T_{2c} = T_2 - \\varepsilon(T_2 - T_{amb}) = '+d(o.T2,1)+' - '+d(c.icEff,2)+'('+d(o.T2,1)+' - '+d(o.T0,1)+') = '+d(o.T2c,1)+'\\ \\mathrm{K} \\)</div>';eq+='<div class="eq-line">\\( W_T = \\dot m_t c_{pg} T_3 \\eta_t\\left[1-PR_t^{-0.248}\\right] = '+d(o.mt,4)+'\\times1150\\times'+d(o.T3,0)+'\\times'+d(o.turb.eta,3)+'\\times[1-'+d(o.PRt,3)+'^{-0.248}] = '+d(o.Wt/1000,2)+'\\ \\mathrm{kW} \\)</div>'}
eq+='<div class="eq-line">\\( \\dot m_a = \\eta_v\\dfrac{p_{man}}{RT_{man}}V_d\\dfrac{N}{120} = '+d(o.nv,3)+'\\times\\dfrac{'+d(o.pm,0)+'}{287\\times'+d(o.T2c,1)+'}\\times'+d(c.Vd,4)+'\\times\\dfrac{'+d(o.N,0)+'}{120} = '+d(o.ma,4)+'\\ \\mathrm{kg/s} \\)</div>';eq+='<div class="eq-line">\\( p_{mb} = p_{mi,g} - (p_3 - p_{man}) - p_{mf} = '+d(o.imep/1e5,2)+' - ('+d(o.p3/1e5,2)+' - '+d(o.pm/1e5,2)+') - '+d(o.fmep/1e5,2)+' = '+d(o.bmep/1e5,2)+'\\ \\mathrm{bar} \\)</div>';eq+='<div class="eq-line">\\( P_b = p_{mb}V_d\\dfrac{N}{120} = '+d(o.P/1000,1)+'\\ \\mathrm{kW},\\quad \\eta_b = \\dfrac{P_b}{\\dot m_f\\,LHV} = '+d(o.etaB*100,1)+'\\,\\% \\)</div>';$('lp-eq-body').innerHTML=eq;var T4=c.turbo&&o.turb?o.T3-o.turb.eta*o.turb.dhs/1150*(o.mt/o.mg):o.T3;var rows=[['1 Air filter outlet',o.p1,o.T0],c.turbo?['2 Compressor outlet',o.p2,o.T2]:null,c.turbo?['2c Intercooler outlet',o.p2c,o.T2c]:null,['m Intake manifold',o.pm,o.T2c],['3 Exhaust manifold (turbine in)',o.p3,o.T3],['4 After turbine',o.p4,T4]].filter(Boolean);$('lp-states-body').innerHTML='<div class="tbl-wrap"><table class="state-table"><tr><th>Station</th><th>Pressure</th><th>Temperature</th></tr>'+rows.map(function(r){return'<tr><td>'+r[0]+'</td><td>'+fPa(r[1])+'</td><td>'+fT(r[2])+'</td></tr>'}).join('')+'</table></div>'+'<p class="lp-note">Air '+fFlow(o.ma)+', fuel '+(imp()?nf(o.mf*7936.64,2)+' lb/h':nf(o.mf*3600,2)+' kg/h')+', exhaust '+fFlow(o.mg)+(o.mwg>1e-5?' ('+pct(o.mwg/o.mg,0)+' through the wastegate)':'')+'.</p>';$('lp-shaft-body').innerHTML=c.turbo?'<div class="tbl-wrap"><table class="state-table"><tr><th>Term</th><th>Power</th></tr><tr><td>Turbine</td><td>'+fPow(o.Wt)+'</td></tr><tr><td>Compressor</td><td>'+fPow(o.Wc)+'</td></tr><tr><td>Bearings (∝ ω²)</td><td>'+fPow(o.Wb)+'</td></tr><tr><td>Surplus (accelerates the rotor)</td><td>'+fPow(o.Pnet)+'</td></tr></table></div><p class="lp-note">Rotor inertia J = '+nf(c.J*1e5,2)+'×10⁻⁵ kg·m². The shaft accelerates at dω/dt = surplus / (Jω) = '+nf(o.Pnet/(c.J*Math.max(o.w,1))*60/TAU,0)+' rpm per second. In steady running the surplus is zero.</p>':'<p class="lp-note">No turbocharger fitted.</p>';var tips=[];if(c.turbo&&opNA)
tips.push('Without the turbo this engine would make '+fTq(opNA.T)+' here; with it, '+fTq(o.T)+' — the extra air mass is '+pct(o.ma/Math.max(opNA.ma,1e-6)-1,0)+'.');if(c.turbo)
tips.push('The turbine gets '+fPow(o.Wt)+' from exhaust that an NA engine would throw away; the cost is back pressure: pumping MEP '+fMep(o.pmep)+'.');if(c.turbo&&c.icEff>0)
tips.push('The intercooler takes the charge from '+fT(o.T2)+' to '+fT(o.T2c)+', so it is '+pct((o.T2)/(o.T2c)-1,0)+' denser.');tips.push('Press Floor it at low engine speed and watch the Spool diagram: the delay is the rotor being accelerated by the surplus of turbine power.');tips.push('Open the Efficiency diagram to see the downsizing saving at the same road power.');$('lp-coach-body').innerHTML='<ul class="coach-list">'+tips.map(function(x){return'<li>'+esc(x)+'</li>'}).join('')+'</ul>';if(window.renderMathInElement)
try{window.renderMathInElement($('lp-eq-body'),{delimiters:[{left:'\\(',right:'\\)',display:!1}],throwOnError:!1})}catch(e){}}
function openCalc(){var o=op,c=cfg,d=function(v,n){return nf(v,n).replace(/,/g,'\\,')},html='',n=1;function step(t,f,w,r){html+='<div class="cs-step"><div class="cs-step-hd"><span class="cs-num">'+(n++)+'</span><span class="cs-title">'+t+'</span></div><div class="cs-formula">'+f+'</div><div class="cs-calc">'+w+'</div><div class="cs-result">'+r+'</div></div>'}
html+='<div class="cs-inputs"><span class="cs-badge">Given</span><span class="cs-given">'+esc(c.F.name)+', V<sub>d</sub> = '+d(c.disp,1)+' L, N = '+d(o.N,0)+' rpm, pedal '+d(o.thr*100,0)+' %, r = '+d(c.cr,1)+(c.turbo?', D<sub>2</sub> = '+d(c.D2*1000,1)+' mm, shaft '+d(o.rpmT,0)+' rpm':', naturally aspirated')+', ambient '+d(o.p0/1e5,3)+' bar, '+d(o.T0-273.15,1)+' °C</span></div>';html+='<p class="cs-si-note">Worked in SI; the readouts follow the unit toggle. The numbers are the live operating point, not the steady state, while the turbo is spooling.</p>';if(c.turbo){step('Compressor tip speed and Euler work','\\( U_2 = \\omega D_2/2,\\; \\phi = \\dfrac{\\dot m}{\\rho_1U_2D_2^2},\\; \\psi = 0.86 - 1.55\\phi,\\; \\Delta h_0 = \\psi U_2^2 \\)','\\( U_2 = '+d(o.comp.U,1)+',\\; \\phi = '+d(o.comp.phi,4)+',\\; \\psi = '+d(o.comp.psi,3)+' \\)','\\( \\Delta h_0 = '+d(o.comp.dh/1000,2)+'\\ \\mathrm{kJ/kg} \\)');step('Pressure ratio and outlet temperature','\\( PR = (1+\\eta_c\\Delta h_0/c_pT_1)^{3.5},\\; T_2 = T_1 + \\Delta h_0/c_p \\)','\\( \\eta_c = '+d(o.comp.eta,3)+' \\)','\\( PR = '+d(o.PRc,3)+',\\; T_2 = '+d(o.T2,1)+'\\ \\mathrm{K},\\; W_C = '+d(o.Wc/1000,2)+'\\ \\mathrm{kW} \\)');step('Intercooler','\\( T_{2c} = T_2 - \\varepsilon(T_2 - T_0) \\)','\\( \\varepsilon = '+d(c.icEff,2)+' \\)','\\( T_{2c} = '+d(o.T2c,1)+'\\ \\mathrm{K},\\; p_{2c} = '+d(o.p2c/1e5,3)+'\\ \\mathrm{bar} \\)')}
step('Air the cylinders take','\\( \\dot m_a = \\eta_v\\dfrac{p_{man}}{RT}V_d\\dfrac{N}{120} \\)','\\( \\eta_v = '+d(o.nv,3)+',\\; p_{man} = '+d(o.pm/1e5,3)+'\\ \\mathrm{bar} \\)','\\( \\dot m_a = '+d(o.ma,4)+'\\ \\mathrm{kg/s} \\)');step('Fuel',c.fuel==='diesel'?'\\( \\dot m_f = \\dot m_a/(\\lambda\\,AFR_s),\\; \\lambda = 1.4/\\text{pedal} \\)':'\\( \\dot m_f = \\dot m_a/(\\lambda\\,14.7) \\)','\\( \\lambda = '+d(o.lam,3)+' \\)','\\( \\dot m_f = '+d(o.mf*1000,3)+'\\ \\mathrm{g/s} \\)');step('Indicated work and exhaust temperature','\\( \\eta_{ig} = 0.80(1-r^{-0.3}),\\; T_3 = T_{man} + \\dfrac{Q(1-\\eta_{ig}-q_{cool})}{\\dot m_g c_{pg}} \\)','\\( \\eta_{ig} = '+d(o.etaIg,3)+',\\; Q = '+d(o.Q/1000,2)+'\\ \\mathrm{kW} \\)','\\( T_3 = '+d(o.T3,0)+'\\ \\mathrm{K} \\)');if(c.turbo)
step('Turbine','\\( \\dot m_t + \\dot m_{wg} = \\dot m_g\\ (\\text{nozzle flow}),\\; W_T = \\dot m_t c_{pg}T_3\\eta_t[1-PR_t^{-0.248}] \\)','\\( p_3 = '+d(o.p3/1e5,3)+'\\ \\mathrm{bar},\\; U/C_s = '+d(o.turb.bsr,3)+',\\; \\eta_t = '+d(o.turb.eta,3)+' \\)','\\( W_T = '+d(o.Wt/1000,2)+'\\ \\mathrm{kW},\\; W_T - W_C - W_{brg} = '+d(o.Pnet/1000,3)+'\\ \\mathrm{kW} \\)');step('Engine output','\\( p_{mb} = p_{mi,g} - (p_3-p_{man}) - p_{mf},\\; P = p_{mb}V_dN/120 \\)','\\( p_{mi,g} = '+d(o.imep/1e5,2)+',\\; p_{mf} = '+d(o.fmep/1e5,2)+'\\ \\mathrm{bar} \\)','\\( P = '+d(o.P/1000,1)+'\\ \\mathrm{kW},\\; T = '+d(o.T,0)+'\\ \\mathrm{N\\,m},\\; BSFC = '+d(o.bsfc,0)+'\\ \\mathrm{g/kWh} \\)');$('calc-modal-body').innerHTML=html;$('calc-modal').classList.add('active');$('calc-modal-close').focus();if(window.renderMathInElement)
try{window.renderMathInElement($('calc-modal-body'),{delimiters:[{left:'\\(',right:'\\)',display:!1}],throwOnError:!1})}catch(e){}}
function closeCalc(){$('calc-modal').classList.remove('active')}
function download(name,blob){var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
function exportCsv(){var o=op,L=[];L.push('Turbocharger Simulator export,'+new Date().toISOString());L.push('Engine,'+(C.PRESETS[st.preset]?C.PRESETS[st.preset].name:'Custom')+','+cfg.F.name+','+cfg.disp+' L');L.push('Turbocharged,'+(cfg.turbo?'yes':'no')+',control,'+cfg.ctrl+',boost set bar,'+(cfg.pSet/1e5));L.push('');L.push('Operating point');L.push('Engine rpm,'+o.N);L.push('Pedal %,'+(o.thr*100).toFixed(1));L.push('Shaft rpm,'+o.rpmT.toFixed(0));L.push('Boost bar g,'+(o.boost/1e5).toFixed(4));L.push('PR compressor,'+o.PRc.toFixed(4));L.push('PR turbine,'+o.PRt.toFixed(4));L.push('T2 K,'+o.T2.toFixed(2));L.push('T2c K,'+o.T2c.toFixed(2));L.push('T3 K,'+o.T3.toFixed(2));L.push('Air kg/s,'+o.ma.toFixed(5));L.push('Brake power kW,'+(o.P/1000).toFixed(3));L.push('Torque N m,'+o.T.toFixed(2));L.push('BMEP bar,'+(o.bmep/1e5).toFixed(3));L.push('BSFC g/kWh,'+o.bsfc.toFixed(2));L.push('');L.push('Full load,rpm,torque N m,power kW,boost bar g,shaft rpm,NA torque N m');var W=wot();W.forEach(function(w,i){L.push(','+w.N.toFixed(0)+','+w.T.toFixed(1)+','+(w.P/1000).toFixed(2)+','+(w.boost/1e5).toFixed(3)+','+w.rpmT.toFixed(0)+','+cache.wotNA[i].T.toFixed(1))});L.push('');L.push('Spool history,t s,boost bar g,torque N m,shaft rpm');hist.forEach(function(h){L.push(','+h.t.toFixed(3)+','+(h.boost/1e5).toFixed(4)+','+h.T.toFixed(1)+','+h.rpmT.toFixed(0))});download('turbocharger.csv',new Blob([L.join('\n')],{type:'text/csv'}))}
function exportPng(){var src=cv;if(st.view==='3d'&&S3D.eng){S3D.eng.frame(host3d());src=S3D.eng.snapshot()}
if(st.view==='anat'){if(SA.fig&&SA.fig.snapshot){SA.fig.snapshot(function(b){if(b)
download('turbocharger-cutaway.png',b);})}
return}
try{src.toBlob(function(b){if(b)
download('turbocharger.png',b);})}catch(e){}}
var ctxMenu=null;function closeCtx(){if(ctxMenu){ctxMenu.remove();ctxMenu=null}}
function copy(t){try{navigator.clipboard.writeText(t)}catch(e){}}
function openCtx(x,y){closeCtx();var o=op,m=document.createElement('div');m.className='ctx-menu';m.setAttribute('role','menu');var items=[['Copy operating point',function(){copy(nf(o.N,0)+' rpm, pedal '+nf(o.thr*100,0)+' %: boost '+fPg(o.boost)+', shaft '+nf(o.rpmT,0)+' rpm, '+fPow(o.P)+', '+fTq(o.T)+', BSFC '+fBsfc(o.bsfc))}],null,['Floor it',floorIt],['Lift off',liftOff],null,['Export CSV',exportCsv],['Export PNG',exportPng],['Show calculations',openCalc],null,[playing?'Pause':'Play',togglePlay],['Reset everything',resetAll]];items.forEach(function(it){if(!it){var sp=document.createElement('div');sp.className='ctx-sep';m.appendChild(sp);return}
var b=document.createElement('button');b.type='button';b.className='ctx-item';b.setAttribute('role','menuitem');b.textContent=it[0];b.addEventListener('click',function(){closeCtx();it[1]()});m.appendChild(b)});document.body.appendChild(m);m.style.left=Math.min(x,window.innerWidth-m.offsetWidth-8)+'px';m.style.top=Math.min(y,window.innerHeight-m.offsetHeight-8)+'px';var f=m.querySelector('button');if(f)
f.focus();}
function togglePlay(){playing=!playing;var b=$('btn-play');b.innerHTML=playing?'&#10073;&#10073; Pause':'&#9654; Play';b.setAttribute('aria-pressed',String(playing))}
function floorIt(){if(!playing)
togglePlay();st.thr=0.12;buildCfg();settle();st.thr=1;cache.spoolTarget=null;spoolT0=simT;lastLag=null;if(wide||diagramOpen)
setPane('spool');syncAll();refresh()}
function liftOff(){if(!playing)
togglePlay();st.thr=0.05;trail=[];if(cfg.turbo&&(wide||diagramOpen))
setPane('map');syncAll();refresh()}
function setPreset(key){if(key==='custom'){st.preset='custom';return}
applyPreset(key);$('preset-select').value=key;S=null;buildCfg();settle();hist=[];trail=[];syncAll();refresh()}
function resetAll(){if(tour.on)
endTour();applyPreset(DEFAULT_PRESET);st.turbo=!0;st.thr=1;st.scale=1;st.alt=0;st.tAmb=298.15;st.timeScale=1;$('preset-select').value=DEFAULT_PRESET;S=null;buildCfg();settle();hist=[];trail=[];syncAll();refresh()}
function setUnits(u){st.units=u==='imp'?'imp':'si';document.querySelectorAll('#units-tabs .pill').forEach(function(b){var on=b.dataset.value===st.units;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});syncAll();refresh()}
function setCtrl(k){if(['wg','vgt','none'].indexOf(k)<0)
return;st.ctrl=k;if(st.preset!=='custom'){st.preset='custom';$('preset-select').value='custom'}
buildCfg();syncAll();refresh()}
function setTurbo(on){st.turbo=!!on;buildCfg();if(on)
settle();trail=[];syncAll();refresh()}
function setPane(p){st.pane=p;document.querySelectorAll('#pane-tabs .pt-pill').forEach(function(b){b.classList.toggle('active',b.dataset.pane===p)});needPaint=!0}
function syncPills(){document.querySelectorAll('#ctrl-tabs .vt-pill').forEach(function(b){var on=b.dataset.ctrl===st.ctrl;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));b.disabled=!st.turbo});document.querySelectorAll('#turbo-tabs .vt-pill').forEach(function(b){var on=(b.dataset.turbo==='1')===st.turbo;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});$('chk-ic').checked=st.ic;$('chk-bov').checked=!!st.bov}
function setMode(m){st.mode=m;document.querySelectorAll('#mode-tabs .pill').forEach(function(b){b.classList.toggle('active',b.dataset.value===m)});$('sim-panel').style.display=m==='simulate'?'':'none';['explore','practice','quiz'].forEach(function(k){$(k+'-panel').style.display=m===k?'':'none'});if(m!=='simulate'&&tour.on)
endTour();if(S3D.eng)
S3D.eng.setOn(m==='simulate'&&st.view==='3d');if(m==='explore')
renderExplore();if(m==='practice'&&!prac.p)
newProblem();if(m==='quiz')
startQuiz();if(m==='simulate'){layout();needPaint=!0}}
var exCat='basics';function renderExplore(){var tabs=$('explore-tabs');if(!tabs.childElementCount){LRN.CATS.forEach(function(c2){var b=document.createElement('button');b.className='pill';b.type='button';b.dataset.cat=c2[0];b.textContent=c2[1];tabs.appendChild(b)});tabs.addEventListener('click',function(e){var b=e.target.closest('.pill');if(b){exCat=b.dataset.cat;renderExplore()}})}
tabs.querySelectorAll('.pill').forEach(function(b){b.classList.toggle('active',b.dataset.cat===exCat)});var grid=$('concept-grid');grid.innerHTML='';LRN.CONCEPTS.filter(function(c2){return c2.cat===exCat}).forEach(function(c2){var d=document.createElement('div');d.className='concept-card';d.innerHTML='<h3>'+esc(c2.title)+'</h3><canvas class="cc-diag" width="320" height="170" role="img" aria-label="'+esc(c2.title)+' diagram"></canvas><p>'+esc(c2.body)+'</p>'+(c2.formula?'<div class="cc-formula">'+c2.formula+'</div>':'');grid.appendChild(d);drawMini(d.querySelector('canvas'),c2.diag)});if(window.renderMathInElement)
try{window.renderMathInElement(grid,{delimiters:[{left:'\\(',right:'\\)',display:!1}],throwOnError:!1})}catch(e){}}
var MINI_VIEW={layout:[380,280,760],compressor:[270,170,220],turbine:[480,170,220],chra:[370,170,200],wastegate:[470,110,260],vgt:[470,170,220],intercooler:[80,340,260],density:[322,400,260],temps:[270,150,260],pumping:[400,330,320],knock:[322,360,240]};function drawMini(canvas,kind){var dpr=Math.min(2,window.devicePixelRatio||1),W=320,H=170;canvas.width=W*dpr;canvas.height=H*dpr;var g=canvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#0f141e';g.fillRect(0,0,W,H);var o2={};ENG_KEYS.forEach(function(k){o2[k]=C.PRESETS[kind==='vgt'?'d20':'p14'][k]});o2.turbo=!0;var c2=C.build(o2),N=kind==='vgt'?2000:4800,s2=C.steady(c2,{N:N,thr:1});var dc={op:s2,c:c2,disp:{flow:!0,temp:!0,labels:!1,gauges:!1,tri:!1,grid:!1},angW:0.4,crank:2.2,flowPhase:{air:5,charge:5,exh:5,oil:5},time:0,hi:null,wheelSlow:'2,500',engSlow:40,fPg:fPg,fT:fT,fTq:fTq,fPow:fPow,fDisp:fDisp,units:{imp:imp()},fs:function(n){return n}};var v=MINI_VIEW[kind];if(v){var k=W/v[2];g.save();g.setTransform(dpr*k,0,0,dpr*k,dpr*(W/2-v[0]*k),dpr*(H/2-v[1]*k));D.system(g,dc);g.restore();return}
var B={x:-50,y:-60,w:W+50,h:H+60},data={hist:[],trail:[]};if(kind==='map'||kind==='balance'){data.map=D.buildMap(C,c2);data.wot=C.wotCurve(c2,8);D.diagram(g,B,'map',Object.assign(dc,{C:C}),data)}else if(kind==='energy')
D.diagram(g,{x:-10,y:-70,w:W+10,h:H+80},'energy',dc,data);else if(kind==='lag'){var Sx=C.initState(c2,{N:2500,thr:0.12}),pts=[],tgt=C.steady(c2,{N:2500,thr:1}).T;for(var i=0;i<=150;i++){var opx=C.step(c2,{N:2500,thr:1},Sx,0.02);pts.push([i*0.02,opx.T])}
g.strokeStyle='rgba(160,180,210,0.3)';g.beginPath();g.moveTo(30,150);g.lineTo(310,150);g.moveTo(30,150);g.lineTo(30,14);g.stroke();g.strokeStyle='#ffb347';g.lineWidth=2.2;g.beginPath();pts.forEach(function(p,j){var X=30+p[0]/3*280,Y=150-p[1]/(tgt*1.15)*130;if(j)
g.lineTo(X,Y);else g.moveTo(X,Y)});g.stroke();var na=C.naPoint(c2,{N:2500,thr:1}).T;g.setLineDash([5,4]);g.strokeStyle='rgba(255,179,71,0.5)';g.beginPath();g.moveTo(30,150-na/(tgt*1.15)*130);g.lineTo(310,150-na/(tgt*1.15)*130);g.stroke();g.setLineDash([]);g.fillStyle='#c3cbe0';g.font='600 10px '+FONT;g.fillText('torque after flooring it at 2 500 rpm',40,22);g.fillText('3 s',296,164);g.fillText('NA (dashed)',220,150-na/(tgt*1.15)*130-6)}else if(kind==='bsr'){g.strokeStyle='rgba(160,180,210,0.3)';g.beginPath();g.moveTo(30,150);g.lineTo(310,150);g.moveTo(30,150);g.lineTo(30,14);g.stroke();g.strokeStyle='#22d3ee';g.lineWidth=2.2;g.beginPath();for(var x=0;x<=1.4;x+=0.02){var X=30+x/1.4*280,e=Math.max(0,2*x/0.7-Math.pow(x/0.7,2)),Y=150-e*120;if(x)
g.lineTo(X,Y);else g.moveTo(X,Y)}
g.stroke();g.fillStyle='#c3cbe0';g.font='600 10px '+FONT;g.fillText('η/ηmax = 2X − X²',120,22);g.fillText('U/Cs',280,164);g.fillText('0.7',30+0.5*280-6,164)}else if(kind==='downsize'||kind==='altitude'){g.fillStyle='#c3cbe0';g.font='600 10.5px '+FONT;if(kind==='downsize'){g.fillText('same road power, two engines:',20,26);bar(60,'NA 2.4 L: throttled, more friction',1.0,'#ff8a65');bar(100,'Turbo 1.4 L: open throttle',0.84,'#22d3ee');g.fillText('fuel per kWh at light load',20,150)}else{g.fillText('power at 3 000 m (70 % air pressure):',20,26);bar(60,'naturally aspirated',0.7,'#ff8a65');bar(100,'turbocharged (spins faster)',1.0,'#22d3ee')}}else if(kind==='map2'){}
function bar(y,t,f,col){g.fillStyle=col;g.fillRect(20,y,260*f,18);g.fillStyle='#0b1018';g.font='700 10px '+FONT;g.fillText(t,26,y+13)}}
var prac={p:null,n:0,ok:0,answered:!1};function newProblem(){prac.p=LRN.makeProblem(Math.floor(Math.random()*LRN.GEN.length));prac.answered=!1;$('practice-prompt').textContent=prac.p.prompt;$('practice-unit').textContent=prac.p.unit;$('practice-input').value='';$('practice-feedback').innerHTML='';$('solution-panel').style.display='none'}
function checkPractice(){var raw=$('practice-input').value,v=parseFloat(raw),fb=$('practice-feedback');if(!prac.p)
return;if(raw.trim()===''||!isFinite(v)){fb.className='feedback';fb.textContent='Type a number first.';return}
var ok=LRN.grade(v,prac.p);if(!prac.answered){prac.n++;if(ok)
prac.ok++;prac.answered=!0}
fb.className='feedback '+(ok?'ok':'bad');var a=Math.abs(prac.p.answer),dd=a>=100?0:a>=10?1:a>=1?2:3;fb.innerHTML=ok?'Correct.':'Not quite. You entered: '+esc(raw)+' | Answer: '+nf(prac.p.answer,dd)+' '+esc(prac.p.unit);$('practice-score').textContent=prac.ok+' / '+prac.n}
function showSolution(){if(!prac.p)
return;var s=$('solution-panel');s.innerHTML=prac.p.sol;s.style.display=''}
var quiz={items:[],i:0,score:0,picked:-1,done:!1};function startQuiz(){quiz.items=LRN.drawQuiz(6);quiz.i=0;quiz.score=0;$('quiz-result').style.display='none';$('quiz-bar').style.display='';showQ()}
function showQ(){var it=quiz.items[quiz.i];quiz.picked=-1;quiz.done=!1;$('quiz-counter').textContent='Q '+(quiz.i+1)+' / '+quiz.items.length;$('quiz-prompt').textContent=it.q;var box=$('quiz-options');box.innerHTML='';it.o.forEach(function(o,j){var b=document.createElement('button');b.type='button';b.className='quiz-opt';b.textContent=String.fromCharCode(65+j)+'. '+o;b.addEventListener('click',function(){if(quiz.done)
return;quiz.picked=j;box.querySelectorAll('.quiz-opt').forEach(function(x,k){x.classList.toggle('selected',k===j)})});box.appendChild(b)});$('quiz-feedback').textContent='';$('btn-quiz-next').disabled=!0;$('btn-quiz-submit').disabled=!1}
function submitQ(){if(quiz.done||quiz.picked<0){if(quiz.picked<0)
$('quiz-feedback').textContent='Choose an answer first.';return}
var it=quiz.items[quiz.i],ok=quiz.picked===it.a;quiz.done=!0;if(ok)
quiz.score++;$('quiz-options').querySelectorAll('.quiz-opt').forEach(function(x,k){x.classList.toggle('correct',k===it.a);x.classList.toggle('wrong',k===quiz.picked&&!ok)});$('quiz-feedback').className='feedback '+(ok?'ok':'bad');$('quiz-feedback').textContent=ok?'Correct.':'The answer is '+String.fromCharCode(65+it.a)+'.';$('btn-quiz-next').disabled=!1;$('btn-quiz-submit').disabled=!0}
function nextQ(){if(quiz.i<quiz.items.length-1){quiz.i++;showQ();return}
$('quiz-bar').style.display='none';var r=$('quiz-result'),pcn=Math.round(100*quiz.score/quiz.items.length),stars=pcn>=90?3:pcn>=60?2:pcn>=30?1:0;r.innerHTML='<div class="qr-header"><span class="qr-score">'+quiz.score+' / '+quiz.items.length+'</span><span class="qr-pct">'+pcn+' % '+'★★★'.slice(0,stars)+'☆☆☆'.slice(0,3-stars)+'</span></div><p class="qr-msg">'+(pcn>=80?'Excellent — you know your turbos.':pcn>=50?'Good. Re-read the Explore cards you missed.':'Keep going — the Explore tab covers every question.')+'</p><button class="btn btn-primary qr-retry" id="btn-quiz-retry" type="button">Try another quiz</button>';r.style.display='';$('btn-quiz-retry').addEventListener('click',startQuiz)}
var TOUR=[{hi:'filter',t:'Fresh air enters through the air filter. In a naturally aspirated engine this is all the cylinders get: air at atmospheric pressure.'},{hi:'compressor',t:'The compressor wheel spins at up to 200 000 rpm. Its blades fling the air outwards; the volute slows it down so its speed becomes pressure. The work it does is set by its tip speed: Δh = ψU².'},{hi:'ic',t:'Compressing the air heated it to over 100 °C. The intercooler cools it back towards ambient, so it is denser and less likely to knock.'},{hi:'cylinder',t:'The cylinder now fills with air well above atmospheric pressure: more air, so the engine can burn more fuel and make more torque from the same size.'},{hi:'turbine',t:'The hot exhaust that an ordinary engine would throw away expands through the turbine and spins it. Turbine and compressor share one shaft: in steady running their powers balance.'},{hi:'bearings',t:'The shaft floats on oil in two journal bearings in the centre housing. Engine oil also carries the heat away from the hot turbine side.'},{hi:'wastegate',t:'At the boost set point the controller opens the wastegate (or turns the VGT vanes) so the turbine gets only the energy it needs. Without it the turbo would overspeed.',act:'steady'},{hi:'gauges',t:'Now floor it from light load: the boost and torque take about a second to arrive while the turbine accelerates the rotor. That is turbo lag — watch the Spool diagram.',act:'floor'}];var tour={on:!1,i:0,playing:!0,hold:0};function startTour(){if(st.view!=='2d')
setView('2d',!0);tour.on=!0;tour.playing=!0;$('explain-bar').hidden=!1;card.classList.add('explaining');$('btn-explain').setAttribute('aria-pressed','true');buildDots();goTour(0)}
function endTour(){tour.on=!1;$('explain-bar').hidden=!0;card.classList.remove('explaining');$('btn-explain').setAttribute('aria-pressed','false');needPaint=!0}
function buildDots(){var d=$('ex-dots');d.innerHTML='';TOUR.forEach(function(_,i){var b=document.createElement('button');b.type='button';b.className='ex-dot';b.setAttribute('aria-label','Step '+(i+1));b.addEventListener('click',function(){goTour(i)});d.appendChild(b)})}
function goTour(i){tour.i=clamp(i,0,TOUR.length-1);tour.hold=0;var s=TOUR[tour.i];if(s.act==='floor')
floorIt();else if(s.act==='steady'){st.thr=1;syncAll()}
if(!playing)
togglePlay();setText('ex-step',(tour.i+1)+' / '+TOUR.length);setText('ex-sub',s.t);setText('explain-live',s.t);$('ex-dots').querySelectorAll('.ex-dot').forEach(function(b,k){b.classList.toggle('active',k===tour.i)});needPaint=!0}
function tourStep(dt){if(!tour.playing)
return;tour.hold+=dt;if(tour.hold>8){if(tour.i<TOUR.length-1)
goTour(tour.i+1);else{tour.playing=!1;$('btn-ex-play').innerHTML='&#9654;'}}}
function drawTourCaption(g){var s=TOUR[tour.i],fs=wide?13:12,maxW=sysBox.w-40,words=s.t.split(' '),lines=[],cur='';g.font='600 '+fs+'px '+FONT;words.forEach(function(wd){var tr=cur?cur+' '+wd:wd;if(g.measureText(tr).width>maxW){lines.push(cur);cur=wd}else cur=tr});if(cur)
lines.push(cur);var bh=lines.length*(fs+4)+14,by=sysBox.y+sysBox.h-bh-26;g.fillStyle='rgba(8,11,18,0.9)';g.fillRect(sysBox.x+14,by,sysBox.w-28,bh);g.strokeStyle='rgba(253,230,138,0.6)';g.strokeRect(sysBox.x+14.5,by+0.5,sysBox.w-29,bh-1);g.fillStyle='#fdf6e3';g.textAlign='left';g.textBaseline='top';lines.forEach(function(ln,i){g.fillText(ln,sysBox.x+22,by+8+i*(fs+4))})}
var S3D={eng:null,loading:!1},SA={fig:null,loading:!1};function isPhone(){return Math.min(window.innerWidth,window.innerHeight)<560||(window.matchMedia&&matchMedia('(pointer: coarse)').matches&&window.innerWidth<760)}
function initialView(){var q=/[?&]view=(2d|3d|anat)/.exec(location.search);return q?q[1]:'2d'}
var noteT=0;function setView(v,user){if(v==='3d'&&!window.WebGLRenderingContext)
v='2d';st.view=v;document.querySelectorAll('#view-toggle [data-view]').forEach(function(b){var on=b.dataset.view===v;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});$('e3d-stage').hidden=v!=='3d';$('anat-stage').hidden=v!=='anat';cv.style.display=v==='2d'?'':'none';$('canvas-toggles').style.display=v==='2d'?'':'none';if(v!=='2d'&&tour.on)
endTour();if(v==='3d'){load3d();if(isPhone()&&user){var n=$('tc3d-note');n.hidden=!1;clearTimeout(noteT);noteT=setTimeout(function(){n.hidden=!0},6000)}}
if(v==='anat')
loadAnat();if(S3D.eng)
S3D.eng.setOn(v==='3d'&&st.mode==='simulate');layout()}
function addScript(src,cb,fail){var s=document.createElement('script');s.src=src;s.onload=cb;s.onerror=fail;document.head.appendChild(s)}
function load3d(){if(S3D.eng||S3D.loading)
return;S3D.loading=!0;function fail(){S3D.loading=!1;setView('2d')}
function go(){addScript('https://sakhtotoolid.ir/lab-pages/tools/turbocharger/turbo3d.js?v=2',function(){S3D.loading=!1;if(!window.TC3D){setView('2d');return}
var eng=window.TC3D.create();eng.mount($('e3d-stage'));if(!eng.ok){var sw=$('sim-warn');sw.style.display='';sw.textContent=eng.reason||'3D is not available here; showing the 2D drawing.';setView('2d');return}
S3D.eng=eng;eng.setOn(st.view==='3d'&&st.mode==='simulate')},fail)}
if(window.GL3D)
go();else addScript('https://sakhtotoolid.ir/lab-pages/shared/mehr_3/gl3d.js?v=3',go,fail)}
function loadAnat(){if(SA.fig||SA.loading)
return;SA.loading=!0;addScript('https://sakhtotoolid.ir/lab-pages/tools/turbocharger/anathomy.js?v=1',function(){SA.loading=!1;if(!window.TCANAT){setView('2d');return}
SA.fig=window.TCANAT.mount($('anat-stage'))},function(){SA.loading=!1;setView('2d')})}
function host3d(){return{op:op,c:cfg,S:S,angW:angW,crank:crank,time:simT,units:st.units,imp:imp(),flow:flowPhase,cfgKey:cfgKey,fPg:fPg,fT:fT,fTq:fTq,fPow:fPow,wheelSlow:WHEEL_SLOW,engSlow:ENG_SLOW,rgb:D.tempRGB,cycle:D.cycleState,playing:playing}}
function bind(){buildParams();$('mode-tabs').addEventListener('click',function(e){var b=e.target.closest('.pill');if(b)
setMode(b.dataset.value);});$('btn-play').addEventListener('click',togglePlay);$('btn-floor').addEventListener('click',floorIt);$('btn-lift').addEventListener('click',liftOff);$('btn-reset').addEventListener('click',resetAll);$('btn-explain').addEventListener('click',function(){if(tour.on)
endTour();else startTour()});$('preset-select').addEventListener('change',function(){setPreset(this.value)});$('units-tabs').addEventListener('click',function(e){var b=e.target.closest('.pill');if(b)
setUnits(b.dataset.value);});$('pane-tabs').addEventListener('click',function(e){var b=e.target.closest('.pt-pill');if(b)
setPane(b.dataset.pane);});$('view-toggle').addEventListener('click',function(e){var b=e.target.closest('[data-view]');if(b){setView(b.dataset.view,!0);return}
var cB=e.target.closest('[data-ctrl]');if(cB){setCtrl(cB.dataset.ctrl);return}
var tB=e.target.closest('[data-turbo]');if(tB)
setTurbo(tB.dataset.turbo==='1');});$('tc3d-note-x').addEventListener('click',function(){$('tc3d-note').hidden=!0});$('share-units').addEventListener('change',function(){setUnits(this.value)});$('share-ctrl').addEventListener('change',function(){setCtrl(this.value)});$('share-turbo').addEventListener('change',function(){setTurbo(this.value!=='0')});$('chk-ic').addEventListener('change',function(){st.ic=this.checked;if(st.ic&&!(st.icEff>0))
st.icEff=0.75;buildCfg();syncAll();refresh()});$('chk-bov').addEventListener('change',function(){st.bov=this.checked?1:0;buildCfg();refresh()});$('btn-diagram').addEventListener('click',function(){diagramOpen=!diagramOpen;this.classList.toggle('open',diagramOpen);this.setAttribute('aria-expanded',String(diagramOpen));this.querySelector('.dt-lbl').textContent=diagramOpen?'Hide diagram':'Show diagram';layout()});$('btn-calc').addEventListener('click',openCalc);$('calc-modal-close').addEventListener('click',closeCalc);$('calc-modal').addEventListener('click',function(e){if(e.target===this)
closeCalc();});$('btn-export-csv').addEventListener('click',exportCsv);$('btn-export-png').addEventListener('click',exportPng);var dmap={'chk-flow':'flow','chk-temp':'temp','chk-labels':'labels','chk-gauges':'gauges','chk-tri':'tri','chk-grid':'grid','chk-na':'na'};Object.keys(dmap).forEach(function(id){$(id).addEventListener('change',function(){st.show[dmap[id]]=this.checked;needPaint=!0})});$('cvt-reset').addEventListener('click',function(){Object.keys(dmap).forEach(function(id){var el=$(id);if(!el.checked){el.checked=!0;el.dispatchEvent(new Event('change'))}})});$('learn-expand-all').addEventListener('click',function(){document.querySelectorAll('.learn-card').forEach(function(d){d.open=!0})});$('learn-collapse-all').addEventListener('click',function(){document.querySelectorAll('.learn-card').forEach(function(d){d.open=!1})});$('btn-check').addEventListener('click',checkPractice);$('btn-solution').addEventListener('click',showSolution);$('btn-next-practice').addEventListener('click',newProblem);$('practice-input').addEventListener('keydown',function(e){if(e.key==='Enter')
checkPractice();});$('btn-quiz-submit').addEventListener('click',submitQ);$('btn-quiz-next').addEventListener('click',nextQ);$('btn-ex-prev').addEventListener('click',function(){goTour(tour.i-1)});$('btn-ex-next').addEventListener('click',function(){goTour(tour.i+1)});$('btn-ex-play').addEventListener('click',function(){tour.playing=!tour.playing;this.innerHTML=tour.playing?'&#10073;&#10073;':'&#9654;';if(tour.playing&&tour.i===TOUR.length-1)
goTour(0);});$('btn-ex-exit').addEventListener('click',endTour);var drag=null;function dpt(ev){var r=cv.getBoundingClientRect(),x=(ev.clientX-r.left)*LW/r.width,y=(ev.clientY-r.top)*LH/r.height,X=sysXf();return{x:(x-X.ox)/X.k,y:(y-X.oy)/X.k,inSys:x>=sysBox.x&&x<=sysBox.x+sysBox.w&&y>=sysBox.y&&y<=sysBox.y+sysBox.h}}
function onThrottle(q){return q.inSys&&Math.hypot(q.x-192,q.y-500)<30}
cv.addEventListener('pointerdown',function(ev){if(ev.button!==0)
return;var q=dpt(ev);if(!onThrottle(q))
return;drag={y:ev.clientY,thr:st.thr};if(cv.setPointerCapture)
cv.setPointerCapture(ev.pointerId);ev.preventDefault()});cv.addEventListener('pointermove',function(ev){if(!drag){cv.style.cursor=onThrottle(dpt(ev))?'ns-resize':'';return}
st.thr=clamp(drag.thr+(drag.y-ev.clientY)/120,0.03,1);syncParam('thr');refresh()});function endDrag(){drag=null}
cv.addEventListener('pointerup',endDrag);cv.addEventListener('pointercancel',endDrag);cv.addEventListener('contextmenu',function(e){e.preventDefault();openCtx(e.clientX,e.clientY)});document.addEventListener('click',function(e){if(ctxMenu&&!ctxMenu.contains(e.target))
closeCtx();});document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(ctxMenu){closeCtx();return}
if($('calc-modal').classList.contains('active')){closeCalc();return}
if(tour.on){endTour();return}}
var tag=(e.target&&e.target.tagName)||'';if(/INPUT|TEXTAREA|SELECT/.test(tag)||st.mode!=='simulate')
return;if(tour.on&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();goTour(tour.i+(e.key==='ArrowRight'?1:-1));return}
if(e.target&&e.target.classList&&e.target.classList.contains('e3d-gl'))
return;if(e.key===' '&&tag!=='BUTTON'){e.preventDefault();togglePlay()}else if(e.key==='f'||e.key==='F')
floorIt();else if(e.key==='l'||e.key==='L')
liftOff();});var ro=window.ResizeObserver?new ResizeObserver(function(){layout()}):null;if(ro)
ro.observe(card);else window.addEventListener('resize',layout);if(window.IntersectionObserver)
new IntersectionObserver(function(en){visible=en[0].isIntersecting;if(visible)
needPaint=!0}).observe(card);document.addEventListener('visibilitychange',function(){lastT=0;needPaint=!0});window.addEventListener('pageshow',function(){lastT=0;needPaint=!0})}
function init(){bind();buildCfg();settle();syncAll();refresh();setPane('map');setView(initialView(),!1);var pb=$('btn-play');pb.innerHTML=playing?'&#10073;&#10073; Pause':'&#9654; Play';pb.setAttribute('aria-pressed',String(playing));layout();requestAnimationFrame(frame);window.__TC={st:st,cfg:function(){return cfg},op:function(){return op},S:function(){return S},setParam:setParam,setPreset:setPreset,setView:setView,setPane:setPane,floorIt:floorIt,liftOff:liftOff,host3d:host3d,s3d:S3D,sa:SA,advance:advance,paint:paint,effStep:effStep,eff:function(){return effJob}}}
if(document.readyState==='loading')
document.addEventListener('DOMContentLoaded',init);else init()})()
;