const BASE='http://localhost:5277/';
async function main(){
  const resp=await fetch(`http://127.0.0.1:9223/json/new?${encodeURIComponent(BASE)}`,{method:'PUT'});
  const tab=await resp.json(); const ws=new WebSocket(tab.webSocketDebuggerUrl);
  let id=0; const pend=new Map();
  const send=(m:any,p:any={})=>new Promise<any>(res=>{const i=++id;pend.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
  await new Promise(r=>ws.onopen=r);
  ws.onmessage=(e)=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m.result);pend.delete(m.id);}};
  await send('Runtime.enable');
  const ev=async(x:string)=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails.exception?.description));return r.result.value;};
  const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
  await sleep(800);
  // 选乘除题套（第3张）与国手段位（最后一张）
  await ev(`[...document.querySelectorAll('.set-card')][2].click()`);
  await ev(`[...document.querySelectorAll('.rank-card')][4].click()`);
  await ev(`document.querySelector('.primary-btn').click()`);
  await sleep(200);
  await ev(`window.__cb=(rod,dL,dU)=>{const grp=[...document.querySelectorAll('.abacus-svg g')][rod];const click=el=>el&&el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));const L=[...grp.querySelectorAll('.bead-lower')],U=[...grp.querySelectorAll('.bead-upper')];for(let i=0;i<Math.abs(dL);i++){dL>0?click(L.find(b=>!b.classList.contains('bead-active'))):click(L.filter(b=>b.classList.contains('bead-active')).pop());}for(let i=0;i<Math.abs(dU);i++){dU>0?click(U.find(b=>!b.classList.contains('bead-active'))):click(U.filter(b=>b.classList.contains('bead-active')).pop());}};`);
  const total = await ev(`(async()=>{const {PROBLEM_SETS}=await import('/src/core/problems.ts');return PROBLEM_SETS[2].problems.length;})()`);
  for(let p=0;p<total;p++){
    const gj=await ev(`(async()=>{const {solveProblem}=await import('/src/core/planner.ts');const {PROBLEM_SETS}=await import('/src/core/problems.ts');const pill=document.querySelector('.problem-pill').textContent;const set=PROBLEM_SETS.find(s=>s.problems.some(pr=>pill.includes(pr.text)));const pr=set.problems.find(x=>pill.includes(x.text));return JSON.stringify(solveProblem(pr).actions.flatMap(a=>a.gestures));})()`);
    for(const g of JSON.parse(gj)){ await ev(`__cb(${g.rod},${g.lower},${g.upper})`); await sleep(5); }
    const rd=await ev(`document.querySelector('.reading-value').textContent`);
    const can=await ev(`!document.querySelector('.primary-btn').disabled`);
    const pill=await ev(`document.querySelector('.problem-pill').textContent.trim()`);
    console.log(pill,'读数=',rd,'可提交=',can);
    if(!can) throw new Error('乘除题手势复现失败: '+pill);
    await ev(`document.querySelector('.primary-btn').click()`); await sleep(100);
    await ev(`document.querySelector('.primary-btn').click()`); await sleep(120);
  }
  const review=await ev(`!!document.querySelector('.review-screen')`);
  const kinds=await ev(`[...document.querySelectorAll('.kind-badge')].map(e=>e.textContent).filter((v,i,a)=>a.indexOf(v)===i).join(',')`);
  console.log('复盘页:',review,'| 出现的口诀类:',kinds);
  ws.close();
  if(!review) throw new Error('未到复盘页');
  console.log('乘除端到端验证通过');
}
main().catch(e=>{console.error(e);process.exit(1);});
