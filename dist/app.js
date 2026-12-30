const $=q=>document.querySelector(q);
const glyph={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 11h18M7 15h3m4 0h3M7 18h3',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
 flask:'M9 3h6M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3m-6 12h8',
 building:'M2 21h20M5 21V4h10v17m0-13h5v13M8 8h.5m3 0h.5m-4 4h.5m3 0h.5M9 21v-5h2v5',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',x:'M6 6l12 12M6 18L18 6',
 sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z',
 layers:'M12 3 2 8l10 5 10-5-10-5M2 12l10 5 10-5M2 16l10 5 10-5',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 center:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v3m0 14v3M2 12h3m14 0h3m-10 0h.1',
 alert:'M10.4 4q1.6-2.8 3.2 0l8.1 14Q23 21 20 21H4q-3 0-1.7-3zM12 9v4m0 4h.01',
 laptop:'M5 17V5h14v12M4 17h16l2 3H2z',
 book:'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14',
 people:'M15 21v-2a6 4 0 0 0-12 0v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 4q5 0 5 5',
 route:'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6m12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 6h7a3 3 0 1 1 0 6H8a3 3 0 1 0 0 6h7',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 check:'M4 12l5 5L20 6',ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-15 0 4 4 6-7',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',list:'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1'
};
function icon(key){return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="'+glyph[key]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const btn=(action,t,ic='',style='plain',attrs='')=>'<button class="'+style+'" data-do="'+action+'" '+attrs+'>'+(ic?icon(ic):'')+t+'</button>';
const ico=(act,ic,title)=>btn(act,'',ic,'icon','aria-label="'+title+'" title="'+title+'"');
const def=()=>({data:{...presets[0]},order:[0,1,2],logs:[],approved:false});
let state=def(),page=0,preview=-1,routeOn=true,labelsOn=true,expanded=false,zoom=1,dx=0,dy=0;
try{let old=JSON.parse(sessionStorage.getItem('roomshift1'));if(old&&old.data&&old.order)state=old}catch{}
let data=state.data,order=state.order;
const dialog=$('dialog'),main=$('main');
function save(title,body){
 state.logs.unshift({title,body,at:new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'})});
 try{sessionStorage.setItem('roomshift1',JSON.stringify(state))}catch{}
}
function notice(t){$('#toast').textContent=t;$('#toast').className='on';clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#toast').className='',3000)}
const loc=j=>letter(j)+' · '+rooms[j];
const windowText=()=> '10:00–10:'+String(data.limit).padStart(2,'0');
const affected=(schedule=order)=>schedule.map((j,i)=>check(data,i,j).length?i:-1).filter(i=>i>=0);
const pill=(t,kind='')=>'<span class="pill '+kind+'">'+t+'</span>';
const stat=(ic,t,v)=>'<div class="stat">'+icon(ic)+'<span>'+t+'</span><strong>'+v+'</strong></div>';
const title=(ic,t)=>'<div class="subject s'+ic+'">'+icon(ic)+'</div>'+t;
// Keep scenario changes separate from previews. Only the approval action writes
// a proposed assignment into the current timetable and session activity.
function show(h,body,foot=''){
 dialog.innerHTML='<div class="modalhead"><h2 id="dlgTitle">'+h+'</h2>'+ico('close','x','Close')+'</div><div class="modalbody">'+body+'</div>'+(foot?'<div class="modalfoot">'+foot+'</div>':'');
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function tm(i,j,d=data){return time(d,i,j)+' min'}
function panel(result){
 const blocked=affected(),a=blocked[0]??0,c=classes[a],j=order[a],late=time(data,a,j)-data.limit;
 const idle=!blocked.length;
 if(preview>=0){
  const plan=result.options[preview],newJ=plan.order[a];
  return pill(icon('swap')+' Proposed change','safe')+'<h2>'+(plan.moves===1?'Move one class':plan.moves===2?'Swap two rooms':'Reassign three rooms')+'</h2><p>All classes fit and can arrive within '+data.limit+' minutes. Review the changes before applying them.</p><div class="stats">'+
   plan.order.map((k,i)=>stat(classes[i].icon,classes[i].name,order[i]===k?'Keep '+letter(k):letter(order[i])+' → '+letter(k))).join('')+
   stat('route',c.name+' journey','<em>'+time(data,a,j)+' → '+tm(a,newJ)+'</em>')+'</div>'+
   btn('explain','Compare assignments','list','textlink')+
   '<div class="actions">'+btn('cancel','Cancel')+btn('approve','Approve','check','primary')+'</div>';
 }
 if(idle){
  return pill(icon('ok')+(state.approved?' Changes applied':' All clear'),'safe')+'<h2>'+(state.approved?'Schedule updated':'All routes on time')+'</h2><p>'+(data.lift?'The North Hall lift is in service.':'The North Hall lift is out of service.')+' All three classes meet the current room and travel requirements.</p><div class="stats">'+stat('people','Students covered','70 / 70')+stat('route','Longest journey',Math.max(...order.map((k,i)=>time(data,i,k)))+' min')+stat('clock','Changeover',data.limit+' min')+'</div>'+
   (state.approved?btn('summary','View class update','list','primary wide')+btn('undo','Undo approval','history','textlink'):btn('outage',data.lift?'Simulate lift outage':'Change scenario',data.lift?'alert':'sliders','primary wide'));
 }
 const no=result.options.length===0;
 let outage=a===0&&!data.lift&&j===0&&late>0;
 const label=no?'No valid move':outage?'Active disruption':'Room conflict';
 let heading=outage?'North Hall lift outage':rooms[j]+' conflict';
 let detail=data.report&&outage?'Digital reported '+data.report+' minutes to reach Room A without stairs. Staff review is required.':outage?'The lift in Room A’s building is out of service. Digital needs a step-free route.':check(data,a,j).join('. ')+'.';
 return pill(icon('alert')+label,'danger')+'<h2>'+heading+'</h2><p>'+detail+'</p><div class="stats">'+
 stat(c.icon,blocked.length===1?'Affected class':'Affected classes',blocked.map(i=>classes[i].name).join(', '))+
 stat('people','Students in class'+(blocked.length>1?'es':''),blocked.reduce((s,i)=>s+classes[i].size,0))+
 stat('route',c.name+' journey',(outage?'<del>4 min</del> ':'')+'<b>'+tm(a,j)+'</b>')+
 stat('clock',late>0?'Arrival delay':'Room capacity',late>0?'<b>+'+late+' min</b>':data.seats[j]+' seats')+
 '</div>'+(no?btn('explain','See why no move fits','list','primary wide'):btn('solve',result.options[0]?.moves===1?'Find a new room':'Find a room swap','swap','primary wide'))+
 btn(no?'scenario':'explain',no?'Adjust constraints':'View constraints','','textlink');
}
function schedule(s,all){
 return '<section class="card schedule"><div class="sectionTitle"><h2>'+(all?'Room assignments':preview>=0?'Proposed schedule':'Class schedule')+'</h2>'+
 (all?btn('export','Export CSV','download'):btn('timetable','View timetable','calendar','textlink'))+'</div><div class="tablewrap"><table><thead><tr><th>Class</th><th>Assigned room</th><th>Students</th><th>Travel time</th><th>Status</th><th aria-label="Details"></th></tr></thead><tbody>'+
 s.map((j,i)=>{
  const bad=check(data,i,j).length;
  return '<tr data-do="class" data-j="'+i+'"><td><button data-do="class" data-j="'+i+'" class="classlink">'+title(classes[i].icon,classes[i].name)+'</button></td><td><span class="letter">'+letter(j)+'</span>'+rooms[j]+'</td><td>'+classes[i].size+'</td><td>'+tm(i,j)+'</td><td>'+pill((bad?icon('alert')+' At risk':icon('check')+' On time'),bad?'danger':'safe')+'</td><td>'+icon('right')+'</td></tr>'
 }).join('')+'</tbody></table></div></section>'
}
function mapView(s){
 const i=affected()[0]??0,bad=!!check(data,i,s[i]).length;
 return '<div id="map" class="card '+(expanded?'expanded':'')+'" aria-label="Illustrated campus map"><div id="scene">'+drawMap(s[i],routeOn,labelsOn,bad)+'</div><div class="maptools">'+btn('layers','Map layers '+icon('down'),'layers','plain layerbtn','aria-expanded="false"')+
 '<div id="layers" hidden><label><input type="checkbox" id="route" '+(routeOn?'checked':'')+'> Class route</label><label><input type="checkbox" id="names" '+(labelsOn?'checked':'')+'> Building names</label></div></div><div class="expand">'+ico('full',expanded?'x':'full',expanded?'Close map':'Expand map')+'</div>'+
 '<div class="zooms">'+ico('plus','plus','Zoom in')+ico('minus','minus','Zoom out')+ico('centre','center','Centre map')+'</div>'+
 (routeOn?'<div class="legend '+(bad?'risk':'')+'"><span></span>'+classes[i].name+' · '+(preview>=0?'Proposed route':bad?'Affected route':'Current route')+'</div>':'')+'</div>'
}
function render(){
 const result=solve(data,order),s=preview>=0?result.options[preview].order:order;
 $('nav').innerHTML=['Overview','Timetable','Activity log'].map((t,i)=>btn('nav',t,['grid','calendar','history'][i],'navitem','data-j="'+i+'" '+(i===page?'aria-current="page"':''))).join('');
 const h='<div class="heading"><div><h1>'+['Campus overview','Timetable','Activity log'][page]+'</h1><div class="sub">'+icon('building')+' Harbour College <span></span>'+icon('clock')+windowText()+' changeover</div></div><div class="actions">'+btn('reset','Reset','history')+(page===0?btn('report','Report barrier','alert'):'')+btn('scenario','Change scenario','sliders','primary')+'</div></div>';
 main.innerHTML=h+(page===0?'<div class="dashboard">'+mapView(s)+'<aside class="card">'+panel(result)+'</aside></div>'+schedule(s,false):page===1?schedule(order,true)+
 '<section class="card rooms"><div class="sectionTitle"><h2>Room availability</h2>'+btn('scenario','Edit constraints','sliders','textlink')+'</div>'+rooms.map((r,j)=>btn('room','<span class="letter">'+letter(j)+'</span><strong>'+r+'</strong><span>'+data.seats[j]+' seats</span>'+pill(order.includes(j)?classes[order.indexOf(j)].name:'Available',order.includes(j)?'':'safe')+icon('right'),'','roomrow','data-j="'+j+'"')).join('')+'</section>':
 '<section class="card logs"><div class="sectionTitle"><h2>Session activity</h2>'+btn('logfile','Export log','download')+'</div>'+[...state.logs,{title:'Simulation started',at:'Start',body:'North Hall lift outage · Original timetable loaded.'}].map(e=>'<div class="log">'+icon('history')+'<div><strong>'+e.title+'</strong><p>'+e.body+'</p></div><small>'+e.at+'</small></div>').join('')+'</section>')+
 '<footer>RoomShift <span>·</span> Fictional campus data <span>·</span> '+btn('help','How it works','','textlink')+'</footer>';
 document.body.classList.toggle('isfull',expanded);if(!page)position();
 const full=$('#map.expanded');$('header').inert=!!full; for(const z of main.querySelectorAll('.heading,aside,.schedule,footer'))z.inert=!!full;
}
function explain(){
 const {options,examined}=solve(data,order);
 show('Room constraints','<p>'+examined+' possible assignments checked. '+options.length+' meet every requirement. We prioritise fewer moves, then the shortest worst journey, then the lowest total travel time.</p>'+
 rooms.map((r,j)=>'<div class="reason"><strong>'+loc(j)+' · '+data.seats[j]+' seats</strong>'+classes.map((c,i)=>{let fail=check(data,i,j);return '<div class="'+(fail.length?'fail':'pass')+'">'+icon(fail.length?'x':'check')+'<span>'+c.name+' · '+(fail.length?fail.join('. '):tm(i,j)+', fits')+'</span></div>'}).join('')+'</div>').join('')+
 (options.length?'<h3>Valid assignments</h3>'+options.map(({order:o,moves,worst},i)=>btn('choice','<span>'+o.map((j,k)=>classes[k].name+' '+letter(j)).join(' · ')+'<small>'+moves+' moved · longest trip '+worst+' min</small></span>'+icon('right'),'','choice','data-j="'+i+'"')).join(''):'<p>No combination works. Ask staff to review seating or the changeover window.</p>'));
}
function report(){
 show('Report a barrier','<p>Try the student view for Digital’s next class in North Hall. This fictional report updates the simulation only.</p>'+
 '<form id="reportForm"><div class="reason"><strong>Room A · Lift unavailable</strong><p>Digital · '+windowText()+' changeover</p></div><label class="field">Step-free journey (minutes)<input id="observed" type="number" min="1" max="60" value="'+(data.report||13)+'" required></label><p class="note">Use an example time. No personal details are collected. Reporting this outage restores the original class assignments.</p></form>',btn('close','Cancel')+'<button type="submit" class="primary" form="reportForm">Simulate report</button>');
 $('#reportForm').onsubmit=e=>{
  e.preventDefault();
  const minutes=+$('#observed').value;
  applyScenario({...data,report:minutes,lift:false,name:'Student report · '+minutes+' min step-free journey to A'});
 };
}
function scenario(){
 show('Change scenario','<p>Choose a preset or adjust the values. Applying a scenario resets rooms and restores the standard journey times.</p><div class="presetgrid">'+presets.map((m,i)=>btn('preset','<span><strong>'+m.name+'</strong><small>'+m.detail+'</small></span>','','preset','data-j="'+i+'"')).join('')+'</div>'+
 '<form id="config"><label class="switch"><input id="lift" type="checkbox">North Hall lift in service</label><label class="field">Changeover (minutes)<input id="limit" type="number" min="2" max="15" required></label><h3>Room capacity</h3><div class="seats">'+rooms.map((r,i)=>'<label>'+letter(i)+' · '+r+'<input type="number" min="1" max="100" id="room'+i+'" required></label>').join('')+'</div></form>',btn('close','Cancel')+'<button class="primary" type="submit" form="config">Apply scenario</button>');
 function sync(){
  let i=presets.findIndex(p=>p.lift===$('#lift').checked&&p.limit===+$('#limit').value&&p.seats.every((v,k)=>v===+$('#room'+k).value));
  dialog.querySelectorAll('.preset').forEach((el,k)=>el.setAttribute('aria-pressed',k===i));
 }
 const f=$('#config');
 f.fill=m=>{$('#lift').checked=m.lift;$('#limit').value=m.limit;m.seats.forEach((v,k)=>$('#room'+k).value=v);sync()};
 f.fill(data);f.oninput=sync;f.onsubmit=e=>{
  e.preventDefault();let idx=$('.preset[aria-pressed="true"]')?.dataset.j;
  applyScenario({lift:$('#lift').checked,limit:+$('#limit').value,seats:rooms.map((_,i)=>+$('#room'+i).value),name:presets[idx]?.name||'Custom scenario'});
 }
}
function applyScenario(m){
 state.data=data=m;state.order=order=[0,1,2];state.approved=false;page=0;preview=-1;
 save(m.name,'Lift '+(m.lift?'working':'out of service')+' · '+m.limit+' min changeover · Seats A–D: '+m.seats.join(', '));
 dialog.close();render();notice('Scenario applied');window.scrollTo(0,0);
}
function summary(){
 const update=order.map((j,i)=>classes[i].name+' · '+loc(j)+' · '+tm(i,j));
 show('Class update','<p>Suggested notice for the '+windowText()+' changeover. No messages have been sent.</p><div class="reason"><strong>Harbour College · Updated rooms</strong>'+update.map(t=>'<p>'+t+'</p>').join('')+'<p>North Hall lift '+(data.lift?'in service.':'out of service. Please use the step-free alternative.')+'</p></div>',btn('close','Close')+btn('export','Export schedule','download','primary'));
}
function download(t,name,type='text/plain'){
 const el=document.createElement('a'),u=URL.createObjectURL(new Blob([t],{type}));
 el.href=u;el.download='RoomShift-'+name;document.body.append(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)
}
function navigate(i){page=i;preview=-1;expanded=false;render();window.scrollTo(0,0)}
function position(){
 const m=$('#map'),s=$('#scene');if(!m)return;
 let limX=Math.max(0,(s.offsetWidth*zoom-m.clientWidth)/2),limY=Math.max(0,(s.offsetHeight*zoom-m.clientHeight)/2);
 dx=Math.max(-limX,Math.min(limX,dx));dy=Math.max(-limY,Math.min(limY,dy));
 s.style.transform='translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale('+zoom+')';m.style.setProperty('--zoom',zoom);
 m.querySelector('[data-do="minus"]').disabled=zoom<=1;m.querySelector('[data-do="plus"]').disabled=zoom>=2.5;
}
let drag;
document.addEventListener('pointerdown',e=>{
 const m=e.target.closest('#map');if(!m||e.target.closest('button,label,input,.maptools'))return;
 drag={x:e.clientX-dx,y:e.clientY-dy};m.setPointerCapture(e.pointerId)
});
document.addEventListener('pointermove',e=>{if(drag){dx=e.clientX-drag.x;dy=e.clientY-drag.y;position()}});
for(let k of ['pointerup','pointercancel'])document.addEventListener(k,()=>drag=null);
window.addEventListener('resize',position);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open){if(expanded){expanded=false;render();$('.expand button').focus()}else if($('#layers')&&!$('#layers').hidden){$('#layers').hidden=true;$('.layerbtn').setAttribute('aria-expanded',false)}}});
document.addEventListener('change',e=>{
 if(['route','names'].includes(e.target.id)){
  const name=e.target.id;routeOn=$('#route').checked;labelsOn=$('#names').checked;render();$('#layers').hidden=false;$('.layerbtn').setAttribute('aria-expanded',true);$('#'+name).focus();
 }
});
document.addEventListener('click',e=>{
 if($('#layers')&&!e.target.closest('.maptools')){$('#layers').hidden=true;$('.layerbtn').setAttribute('aria-expanded',false)}
 const el=e.target.closest('[data-do]');if(!el)return;
 const j=+el.dataset.j,act=el.dataset.do;
 const list=solve(data,order).options,shown=preview>=0?list[preview].order:order;
 switch(act){
 case 'close':dialog.close();break;
 case 'nav':navigate(j);break;
 case 'timetable':navigate(1);break;
 case 'help':show('How RoomShift works','<p>This simulation uses fictional rooms at Harbour College. No live campus data or personal records are connected.</p><h3>Try the lift outage</h3><p>Digital needs step-free access. With the lift out, the journey to A takes 13 minutes. Select Find a room swap, review the new assignments and approve or cancel the move.</p><h3>Explore other scenarios</h3><p>Change seating, changeover time or lift availability. Limited capacity shows how the system handles a conflict with no solution. Select a building or class for its constraints.</p><h3>What the map means</h3><p>The line illustrates a class journey. Times use the longer incoming or outgoing trip for each class and room. Report barrier lets you change Digital’s step-free time to A. The drawing is not a navigation guide. Staff must verify actual routes and facilities.</p><p>Approvals only change this demo. Activity stays in this tab when browser storage is available.</p>',btn('close','Got it','','primary'));break;
 case 'reset':show('Reset simulation?','<p>Restore the initial lift outage, class assignments and map. This clears the activity log for this tab.</p>',btn('close','Cancel')+btn('confirmReset','Reset simulation','history','primary'));break;
 case 'confirmReset':state=def();data=state.data;order=state.order;routeOn=labelsOn=true;dx=dy=0;zoom=1;try{sessionStorage.removeItem('roomshift1')}catch{}dialog.close();navigate(0);notice('Original scenario restored');break;
 case 'report':report();break;
 case 'scenario':scenario();break;
 case 'preset':$('#config').fill(presets[j]);break;
 case 'outage':if(data.lift)applyScenario({...data,lift:false,name:'Lift outage'});else scenario();break;
 case 'solve':case 'choice':
  dialog.close();if(state.approved||!affected().length){notice('All current assignments are valid');return}
  preview=act==='choice'?j:0;page=0;expanded=false;routeOn=true;zoom=1;dx=dy=0;render();$('aside').setAttribute('tabindex','-1');$('aside').focus({preventScroll:true});break;
 case 'explain':explain();break;
 case 'cancel':preview=-1;render();break;
 case 'approve':{
  if(preview<0||!list[preview])return;
  let o=list[preview].order;
  const changes=o.map((k,i)=>order[i]===k?'':classes[i].name+' '+letter(order[i])+' → '+letter(k)).filter(Boolean).join(' · ');
  state.order=order=o;state.approved=true;preview=-1;save('Room changes approved',changes);render();notice('New rooms applied to the timetable');break}
 case 'summary':summary();break;
 case 'undo':state.approved=false;state.order=order=[0,1,2];save('Approval undone','Original rooms restored');render();break;
 case 'export':download(['Class,Room,Building,Students,Travel (min),Changeover (min),Status',...order.map((k,i)=>[classes[i].name,letter(k),rooms[k],classes[i].size,time(data,i,k),data.limit,check(data,i,k).length?'At risk':'On time'].join(','))].join('\r\n'),'timetable.csv','text/csv');break;
 case 'logfile':download([...document.querySelectorAll('.log')].map(x=>x.innerText).join('\n\n'),'activity.txt');break;
 case 'layers':$('#layers').hidden=!$('#layers').hidden;el.setAttribute('aria-expanded',!$('#layers').hidden);break;
 case 'full':expanded=!expanded;render();$('.expand button').focus();break;
 case 'plus':case 'minus':zoom=Math.max(1,Math.min(2.5,zoom+(act==='plus'?.25:-.25)));position();break;
 case 'centre':zoom=1;dx=dy=0;position();break;
 case 'room':{
  let i=shown.indexOf(j);
  show(loc(j),'<p>'+(preview>=0?'Proposed':'Current')+' room details</p>'+stat('people','Capacity',data.seats[j]+' seats')+stat('calendar','Class',i<0?'Available':classes[i].name)+stat('building','Facilities',j===2?'Fitted lab':j===0?(data.lift?'Lift available':'Lift outage'):'Ground floor')+'<h3>Journey times</h3>'+classes.map((c,k)=>stat(c.icon,c.name,tm(k,j))).join(''),btn('explain','View constraints','list','primary'));break}
 case 'class':{
  let c=classes[j];
  show(c.name+' · '+c.size+' students','<p>'+c.needs+' · '+windowText()+' changeover</p>'+rooms.map((r,k)=>'<div class="reason"><strong>'+loc(k)+(shown[j]===k?(preview>=0?' · Proposed':' · Current'):'')+'</strong><p>'+tm(j,k)+' · '+(check(data,j,k).join('. ')||'Meets class requirements')+'</p></div>').join(''),btn('close','Done','','primary'));break}
 }
});
render();
