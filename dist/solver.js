// Room order is North Hall, Commons, Science Lab, Studio. Each time is
// the longer of the two adjacent journeys using that class's travel needs.
const classes = [
  {name:'Digital',size:24,icon:'laptop',needs:'Step-free access',times:[4,3,6,2]},
  {name:'History',size:28,icon:'book',needs:'Standard classroom',times:[4,2,4,4]},
  {name:'Science',size:18,icon:'flask',needs:'Fitted lab',times:[7,4,2,5]}
];
const rooms=['North Hall','Commons','Science Lab','Studio'];
const presets=[
  {name:'Lift outage',detail:'Find a new step-free route for Digital.',lift:false,seats:[28,30,20,16],limit:5},
  {name:'Normal operations',detail:'All classrooms and the lift are available.',lift:true,seats:[28,30,20,16],limit:5},
  {name:'Extra seating',detail:'The Studio has enough seats for Digital.',lift:false,seats:[28,30,20,24],limit:5},
  {name:'Limited capacity',detail:'North Hall has reduced seating during the outage.',lift:false,seats:[26,30,20,16],limit:5}
];
const letter=i=>'ABCD'[i];
const time=(data,i,j)=>i===0&&j===0&&!data.lift?(data.report??13):classes[i].times[j];
function check(data,i,j){
  const errors=[],t=time(data,i,j);
  if (classes[i].size>data.seats[j]) errors.push('Only '+data.seats[j]+' seats for '+classes[i].size+' students');
  if (i===2&&j!==2) errors.push('Science needs a fitted lab');
  if (!Number.isFinite(t)) errors.push('Journey not verified');
  else if(t>data.limit) errors.push(t+' min exceeds the '+data.limit+' min changeover');
  return errors;
}
function solve(data,base=[0,1,2]){
  const options=[];let examined=0;
  function visit(order){
    if(order.length<classes.length){
      rooms.forEach((_,j)=>{if(!order.includes(j))visit([...order,j])});
      return;
    }
    examined++;
    if(order.some((j,i)=>check(data,i,j).length))return;
    const times=order.map((j,i)=>time(data,i,j));
    options.push({order,moves:order.filter((j,i)=>base[i]!==j).length,
      worst:Math.max(...times), total:times.reduce((a,b)=>a+b,0)});
  }
  visit([]);
  options.sort((a,b)=>a.moves-b.moves||a.worst-b.worst||a.total-b.total);
  return {examined,options};
}
if(typeof module!=='undefined')module.exports={solve,check,time,presets,classes};
