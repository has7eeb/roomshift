// A schematic isometric campus. Screen coordinates are illustrations, not survey data.
const centres=[[625,155],[625,346],[215,155],[215,346]];
const paths=[
 'M420 432L330 387L420 342L330 297L420 252L510 207L560 182',
 'M420 432L510 387L563 360.5',
 'M420 432L330 387L420 342L510 297L420 252L330 207L280 182',
 'M420 432L330 387L277 360.5'
];
function terrain(){
 let seed=42;
 const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 const poly=(pts,fill)=>'<polygon points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="'+fill+'"/>';
 const oval=(x,y,w,h,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'"/>';
 function block(x,y,l,r,h,roof,left,right){
  const a=[x-(l+r)/2,y+(r-l)/4],b=[x+(l-r)/2,y+(l+r)/4],d=[x+(l+r)/2,y+(l-r)/4],e=[x+(r-l)/2,y-(l+r)/4];
  const up=([x,y])=>[x,y-h];
  return poly([a,b,up(b),up(a)],left)+poly([b,d,up(d),up(b)],right)+poly([up(a),up(b),up(d),up(e)],roof)
 }
 function tree(x,y,s=1,thin=false){
  let c=rand()>.55?['#479f80','#78c49a','#adddb1']:['#398973','#61af85','#95d098'];
  return '<g transform="translate('+x+' '+y+') scale('+s+')">'+oval(6,1,14,5,'#527d6a30')+
   '<path d="M0 0V-17" stroke="#786a53" stroke-width="3" stroke-linecap="round"/>'+
   (thin?'<path d="M0 -45 Q-21 -3 0 -7 Q20 -8 0 -45" fill="'+c[0]+'"/><path d="M0 -45 Q-21 -3 0 -7Z" fill="'+c[1]+'"/>':
   oval(0,-19,13,16,c[0])+oval(-3,-22,11,14,c[1])+oval(-5,-27,7,7,c[2]))+'</g>';
 }
 function building(i){
  const [x,y]=centres[i],l=[122,100,86,110][i],r=[80,84,114,68][i],floors=[3,2,2,1][i],h=floors*20+9;
  const trim=['#6687a0','#328c88','#608dad','#bd8562'][i];
  let b=block(x+10,y+4,l+13,r+12,0,'#76958340')+block(x,y,l+10,r+10,4,'#ecf0ed','#bdc9cb','#a8babd');
  b+=block(x,y-4,l,r,h,'#e9eff3','#f6fafb','#bccdd9');
  for(const side of [-1,1]){
   const n=side===-1?l:r,count=Math.round(n/16);
   b+='<g transform="matrix('+side+' -.5 0 1 '+(x+(l-r)/2)+' '+(y+(l+r)/4-4)+')">';
   for(let k=0;k<floors;k++){
    let top=-19-k*20;
    b+='<rect x="0" y="'+(top-2)+'" width="'+n+'" height="2" fill="'+(side===1?'#a8c1cf':'#dde6eb')+'"/>';
    for(let j=0;j<count;j++){
     let X=5+j*(n-6)/count,W=(n-6)/count-4;
     b+='<rect x="'+X+'" y="'+top+'" width="'+W+'" height="13" fill="'+(side<0?'#577993':'#375974')+'"/><rect x="'+X+'" y="'+(top+2)+'" width="'+(W-1)+'" height="10" fill="'+(side<0?'#94bdcf':'#658fa9')+'"/><rect x="'+(X+W/2)+'" y="'+top+'" width="1.2" height="13" fill="#e1edf5"/>';
    }
   }
   if(side===(i===0||i===3?-1:1)){
    b+='<rect x="'+(n/2-13)+'" y="-20" width="26" height="20" fill="#304f68"/><rect x="'+(n/2-10)+'" y="-16" width="20" height="16" fill="#729eb4"/><path d="M'+n/2+' 0v-17" stroke="#c2d3db" stroke-width="2"/><rect x="'+(n/2-18)+'" y="-23" width="36" height="5" fill="'+trim+'"/>';
   }
   b+='</g>'
  }
  let Y=y-h-4;
  b+=block(x,Y,l+4,r+4,5,'#fbfdff','#dce8ee','#afc4d0')+block(x,Y-5,l-10,r-10,0,'#d2dfe6')+block(x,Y-5,l-18,r-18,0,'#e2eaf0');
  if(i===1||i===2){
    for(let a=0;a<3;a++)for(let d=0;d<3;d++)b+=block(x+(a-d)*16,Y-22+(a+d)*8,14,14,2,'#66859e','#b3c7d0','#9fb6bc');
    b+=block(x-3,Y-8,24,26,5,'#f7fafb','#cadbe2','#a1b9c6');
  }else{
    b+=block(x-20,Y-5,30,20,8,'#fff','#d1dde3','#acbfcd');
    for(let k=0;k<2;k++)b+=block(x+22+k*12,Y-12+k*6,10,18,6,'#fdfefe','#ccd9e2','#a3bac5');
    if(i===0)b+=block(x+20,Y+7,28,20,14,'#f8fbfd','#d0dce3','#aec2d0');
  }
  return '<g>'+b+'</g>';
 }
 let out='<rect x="-400" y="-400" width="1700" height="1300" fill="#d7ebdf"/>';
 for(let a=-5;a<6;a++)for(let d=-5;d<6;d++){
  let x=420+(a-d)*90,y=252+(a+d)*45;
  out+=block(x,y,87,87,0,['#cde8d6','#d3ecde','#d6ecdd','#cfead9'][Math.floor(rand()*4)]);
 }
 for(let i=0;i<2800;i++)out+=oval(rand()*1060-110,rand()*610-80,rand()*1.7,.9,'#618e7520');
 for(let i of [-270,-90,90,270])for(let v of [1,-1]){
  const width=Math.abs(i)===270?33:18;
  const base=252+i;
  let d='M-200 '+(base-v*310)+'L1040 '+(base+v*310);
  out+='<path d="'+d+'" stroke="#b4cdc4" stroke-width="'+(width+3)+'"/><path d="'+d+'" stroke="#f9faf5" stroke-width="'+width+'"/>';
  if(width===33)out+='<path d="'+d+'" stroke="#d2dddc" stroke-width="19"/><path d="'+d+'" stroke="white" stroke-width="1.5" stroke-dasharray="12 10"/>';
 }
 out+='<path d="M-120 -18L960 522M-120 522L960 -18" stroke="#fffef7" stroke-width="17"/>';
 for(let [x,y] of centres)out+=block(x,y,160,145,0,'#e9efeb');
 out+=oval(420,162,63,31,'#fbfbf4')+oval(420,163,46,23,'#b9d1cb')+oval(420,160,46,23,'#f5f9f8')+oval(420,160,39,19,'#85ced7')+oval(420,160,29,13,'#a4dee1')+oval(420,159,9,5,'#f7fffe');
 for(let i=-2;i<=2;i++)out+='<path d="M420 156q'+i*5+' -31 '+i*9+' 3" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/>';
 for(let [x,y] of [[406,213],[434,291],[350,256],[492,247],[138,254],[691,250],[423,76],[318,426],[549,432],[55,156],[792,349]]){
  out+=block(x,y,29,10,3,'#adbcb4','#98aba2','#819d95')+block(x,y-4,30,10,3,'#dfae78','#bc8762','#ac7756');
 }
 let stuff=centres.map(([x,y],i)=>[y+35,building(i)]);
 for(let [x,y,n] of [[59,90,6],[88,192,4],[78,354,5],[166,471,5],[788,95,6],[769,192,4],[799,373,5],[671,465,6],[324,51,5],[534,47,5],[420,25,4],[420,85,3],[333,144,2],[506,143,2],[201,258,3],[656,257,3],[361,260,2],[496,271,2],[369,344,1],[420,390,2],[25,265,3],[817,253,4],[319,352,1],[720,35,3],[101,33,4],[541,313,1],[550,452,2],[279,457,3]]){
  for(let i=0;i<n;i++){let X=x+(i-n/2)*19,Y=y+rand()*21;stuff.push([Y,tree(X,Y,.7+rand()*.58,i%3===1)])}
 }
 return out+stuff.sort((a,b)=>a[0]-b[0]).map(a=>a[1]).join('');
}
const art=terrain();
function drawMap(dest,visible,labels,danger,selection){
 let color=danger?'#e14d3f':'#008779';
 const d=dest===0&&data.lift?'M420 432L510 387L420 342L510 297L420 252L510 207L560 182':paths[dest];
 const labelpos=[[622,66],[629,283],[211,84],[205,300]];
 const pins=labelpos.map(([x,y],j)=>'<button data-do="room" data-j="'+j+'" class="pin '+(j===dest?(danger?'bad':'good'):'')+'" style="left:'+x/8.4+'%;top:'+y/4.8+'%" aria-label="Room '+letter(j)+', '+rooms[j]+'"><b>'+letter(j)+'</b>'+(labels?'<span>'+rooms[j]+'</span>':'')+(j===0&&!data.lift?icon('alert'):'')+'</button>').join('');
 return '<svg viewBox="0 0 840 480" aria-hidden="true" width="100%" height="100%">'+art+
 (visible?'<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'" stroke="white" stroke-width="10"/><path d="'+d+'" stroke="'+color+'" stroke-width="6" stroke-dasharray="10 9" class="trail"/></g><circle cx="420" cy="432" r="10" stroke="white" stroke-width="4" fill="'+color+'"/><circle cx="'+[560,563,280,277][dest]+'" cy="'+[182,360.5,182,360.5][dest]+'" r="8" stroke="white" stroke-width="4" fill="'+color+'"/>':'')+'</svg>'+pins;
}
