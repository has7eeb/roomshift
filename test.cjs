const assert=require('node:assert/strict');
const {solve,check,time,presets:p,classes}=require('./dist/solver.js');
for(const [d,count,best] of [[p[1],2,'012'],[p[0],1,'102'],[p[3],0,null],[p[2],3,'312'],[{...p[1],limit:4},2,'012'],[{...p[0],limit:3},0,null]]){
 const {examined,options}=solve(d);
 assert.equal(examined,24);assert.equal(options.length,count);assert.equal(options[0]?.order.join('')??null,best);
}
assert.equal(time(p[0],0,0),13);
assert.equal(solve(p[0],[1,0,2]).options[0].moves,0);
classes[0].times[0]=5;assert.equal(solve(p[1]).options.length,2);
classes[0].times[0]=null;assert.equal(solve(p[1]).options.length,1);
classes[0].times[0]=4;
let n=0;
for(let cap=14;cap<=34;cap++)for(let spare=14;spare<=34;spare++)for(let limit=2;limit<=15;limit++){
 const d={lift:false,limit,seats:[cap,30,20,spare]};
 const expected=[];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  if(i===j||j===2||i===2||d.seats[i]<24||d.seats[j]<28||[13,3,6,2][i]>limit||[4,2,4,4][j]>limit)continue;
  expected.push([i,j,2].join(''));
 }
 const sol=solve(d).options;
 assert.deepEqual(sol.map(v=>v.order.join('')).sort(),expected.sort());
 for(let i=1;i<sol.length;i++)assert(sol[i-1].moves<=sol[i].moves);
 n++;
}
console.log('Eight scenario checks and '+n+' configuration comparisons passed.');
assert.equal(solve({...p[0],report:5}).options[0].moves,0);
assert.equal(solve({...p[0],report:6}).options[0].moves,2);
console.log('Student time reports at the threshold and above passed.');
