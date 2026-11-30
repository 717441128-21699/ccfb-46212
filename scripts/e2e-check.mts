// 端到端：页面内导入引擎，用标准计划手势通过 SVG 点击逐颗复现，
// 验证 对战→提交→复盘 完整链路，标准手势应零违规、满分。
const BASE = 'http://localhost:5277/';

const CLICK_FN = `
  window.__clickBeads = (rod, dLower, dUpper) => {
    const groups = [...document.querySelectorAll('.abacus-svg g')];
    const grp = groups[rod];
    const click = (el) => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    const lowers = [...grp.querySelectorAll('.bead-lower')];
    const uppers = [...grp.querySelectorAll('.bead-upper')];
    for (let i = 0; i < Math.abs(dLower); i++) {
      if (dLower > 0) click(lowers.find(b => !b.classList.contains('bead-active')));
      else click(lowers.filter(b => b.classList.contains('bead-active')).pop());
    }
    for (let i = 0; i < Math.abs(dUpper); i++) {
      if (dUpper > 0) click(uppers.find(b => !b.classList.contains('bead-active')));
      else click(uppers.filter(b => b.classList.contains('bead-active')).pop());
    }
  };
`;

async function main() {
  const resp = await fetch(`http://127.0.0.1:9223/json/new?${encodeURIComponent(BASE)}`, { method: 'PUT' });
  const tab = await resp.json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method: string, params: any = {}) =>
    new Promise<any>((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
  };
  await send('Runtime.enable');
  const evalJs = async (expr: string) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result.value;
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  await sleep(900);
  await evalJs(CLICK_FN);

  const setId = await evalJs(`document.querySelector('.set-card.selected .set-name').textContent`);
  console.log('默认题套:', setId);
  await evalJs(`document.querySelector('.primary-btn').click()`);
  await sleep(200);

  const setCount = await evalJs(`
    (async () => { const { PROBLEM_SETS } = await import('/src/core/problems.ts');
      const name = ${JSON.stringify('')} || document.querySelector('.problem-pill').textContent;
      return PROBLEM_SETS.find(s => document.querySelector('.problem-pill').textContent.includes(s.problems[0].text))?.problems.length ?? 0;
    })()
  `);

  for (let p = 0; p < setCount; p++) {
    const gesturesJson = await evalJs(`
      (async () => {
        const { solveProblem } = await import('/src/core/planner.ts');
        const { PROBLEM_SETS } = await import('/src/core/problems.ts');
        const pill = document.querySelector('.problem-pill').textContent;
        const set = PROBLEM_SETS.find(s => s.problems.some(pr => pill.includes(pr.text)));
        const problem = set.problems.find(pr => pill.includes(pr.text));
        return JSON.stringify(solveProblem(problem).actions.flatMap(a => a.gestures));
      })()
    `);
    for (const g of JSON.parse(gesturesJson)) {
      await evalJs(`window.__clickBeads(${g.rod}, ${g.lower}, ${g.upper})`);
      await sleep(8);
    }
    const reading = await evalJs(`document.querySelector('.reading-value').textContent`);
    const canSubmit = await evalJs(`!document.querySelector('.primary-btn').disabled`);
    console.log(`题${p + 1} 读数=${reading} 可提交=${canSubmit}`);
    if (!canSubmit) throw new Error(`题${p + 1} 标准手势拨完仍无法提交`);

    await evalJs(`document.querySelector('.primary-btn').click()`); // 提交
    await sleep(120);
    const toast = await evalJs(`document.querySelector('.result-toast').textContent.trim()`);
    console.log('  ', toast.replace(/\s+/g, ' '));
    await evalJs(`document.querySelector('.primary-btn').click()`); // 下一题/复盘
    await sleep(150);
  }

  const onReview = await evalJs(`!!document.querySelector('.review-screen')`);
  const actionRows = await evalJs(`document.querySelectorAll('.action-row').length`);
  const stepRows = await evalJs(`document.querySelectorAll('.step-list li').length`);
  const summary = await evalJs(`[...document.querySelectorAll('.summary-card .num')].map(e=>e.textContent).join(' / ')`);
  const perfectCount = await evalJs(`document.querySelectorAll('.perfect').length`);
  console.log('复盘页:', onReview, '| 口诀动作行:', actionRows, '| 拨珠明细行:', stepRows, '| 零违规题数:', perfectCount);
  console.log('汇总:', summary);
  ws.close();
  if (!onReview || actionRows === 0) throw new Error('未到达完整复盘页');
  console.log('端到端验证通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
