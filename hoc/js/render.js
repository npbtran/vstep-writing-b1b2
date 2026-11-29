// Hiển thị các khối nội dung của bài học.
import { esc, rich, $$, shuffle } from './util.js';

export function promptHTML(b) {
  const p = b.prompt || {};
  return `<div class="prompt">
    <div class="prompt-head"><span class="chip ${b.task}">${b.task === 't1' ? 'Task 1' : 'Task 2'}</span>
      <span>${b.min ? `Ít nhất ${b.min} từ` : ''}${b.minutes ? ` · ${b.minutes} phút` : ''}</span></div>
    ${p.intro ? `<p>${esc(p.intro)}</p>` : ''}
    ${p.letter ? `<blockquote>${rich(p.letter)}</blockquote>` : ''}
    ${p.task ? `<p class="prompt-task">${esc(p.task)}</p>` : ''}
    ${p.points?.length ? `<p class="small muted">In your ${b.task === 't1' ? 'letter' : 'answer'}, you should:</p><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${p.footer ? `<p class="small muted">${esc(p.footer)}</p>` : ''}
  </div>`;
}

const quizItem = (it, i, name) => `<div class="qitem" data-a="${it.a}">
  <p class="qs">${i + 1}. ${esc(it.s)}</p>
  <div class="qopts">${it.o.map((o, j) => `<label class="qopt"><input type="radio" name="${name}-${i}" value="${j}"> <span>${esc(o)}</span></label>`).join('')}</div>
  ${it.why ? `<p class="qwhy" hidden>${esc(it.why)}</p>` : ''}
</div>`;

let n = 0;
export function blockHTML(b, ctx = {}) {
  const id = `b${++n}`;
  switch (b.type) {
    case 'text': return `<section class="blk text">${rich(b.md)}</section>`;
    case 'tip': return `<section class="blk tip">${rich(b.md)}</section>`;
    case 'frames':
    case 'list': return `<section class="blk card"><h3>${esc(b.title || '')}</h3><ul class="${b.type === 'frames' ? 'frames' : ''}">${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
    case 'checklist': return `<section class="blk card checklist"><h3>${esc(b.title || 'Tự kiểm tra')}</h3>${(b.items || []).map((x) => `<label><input type="checkbox"> <span>${esc(x)}</span></label>`).join('')}</section>`;
    case 'model': return `<section class="blk card model"><h3>${esc(b.title || 'Bài mẫu')} ${b.level ? `<span class="chip lv">${esc(b.level)}</span>` : ''}</h3><div class="essay">${esc(b.text)}</div>${b.notes ? `<div class="small">${rich(b.notes)}</div>` : ''}</section>`;
    case 'compare': return `<section class="blk card"><h3>${esc(b.title || 'So sánh')}</h3><div class="tbl"><table>${(b.rows || []).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></div></section>`;
    case 'prompt': return `<section class="blk">${b.title ? `<h3>${esc(b.title)}</h3>` : ''}${promptHTML(b)}</section>`;
    case 'plan': return `<section class="blk card plan"><h3>${esc(b.title || 'Dàn ý')}</h3>
      ${b.purpose ? `<p><b>Mục đích:</b> ${esc(b.purpose)}</p>` : ''}
      ${b.plan?.length ? `<h4>Dàn ý 4 đoạn</h4><ol>${b.plan.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      ${b.lang?.length ? `<h4>Ngôn ngữ hữu ích</h4><ul class="frames">${b.lang.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${b.errors?.length ? `<h4>Lỗi thường gặp</h4><ul class="errs">${b.errors.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`;
    case 'toolkit': return `<section class="blk toolkit">${(b.items || []).map((t, i) => `<details class="tk card"${i === 0 ? ' open' : ''}>
      <summary><b>${esc(t.t)}</b>${t.vi ? ` <span class="muted">· ${esc(t.vi)}</span>` : ''}</summary>
      ${t.en ? `<p>${esc(t.en)}</p>` : ''}
      ${t.ex ? `<p class="ex"><span class="lbl ok">Ví dụ</span> ${esc(t.ex)}</p>` : ''}
      ${t.err ? `<p class="ex"><span class="lbl bad">Lỗi hay gặp</span> <s>${esc(t.err)}</s></p>` : ''}
      ${t.fix ? `<p class="ex"><span class="lbl ok">Sửa</span> ${esc(t.fix)}</p>` : ''}
      ${t.q ? `<div class="quiz mini">${quizItem(t.q, 0, `${id}-${i}`).replace('1. ', '')}<button class="btn small" data-check>Kiểm tra</button></div>` : ''}
    </details>`).join('')}</section>`;
    case 'quiz': return `<section class="blk card quiz"><h3>${esc(b.title || 'Luyện tập')}</h3>${(b.items || []).map((it, i) => quizItem(it, i, id)).join('')}
      <div class="row"><button class="btn small" data-check>Kiểm tra</button><span class="qscore"></span></div></section>`;
    case 'order': {
      const items = (b.items || []).map((t, i) => ({ t, i }));
      return `<section class="blk card order"><h3>${esc(b.title || 'Sắp xếp')}</h3><p class="small muted">Dùng nút ▲ ▼ để đổi vị trí, rồi bấm Kiểm tra.</p>
        <ol class="olist">${shuffle(items).map((x) => `<li data-i="${x.i}"><span>${esc(x.t)}</span><span class="mv"><button class="icon" data-up aria-label="Lên">▲</button><button class="icon" data-down aria-label="Xuống">▼</button></span></li>`).join('')}</ol>
        <div class="row"><button class="btn small" data-check-order>Kiểm tra</button><span class="qscore"></span></div></section>`;
    }
    case 'reveal': return `<section class="blk card"><h3>${esc(b.title || '')}</h3>${(b.pairs || []).map(([a, c]) => `<details class="reveal"><summary>${esc(a)}</summary><p>→ ${esc(c)}</p></details>`).join('')}</section>`;
    case 'rubric': return rubricHTML(b);
    case 'write': return ctx.writeHTML ? ctx.writeHTML(b) : `<section class="blk">${promptHTML(b)}</section>`;
    default: return '';
  }
}

function rubricHTML(b) {
  const r = b.rubric || {};
  const crit = r.crit || [];
  const tab = (task) => `<div class="tbl"><table><tr><th>Tiêu chí</th><th>B1</th><th>B2</th></tr>${crit.map((c) => `<tr><th>${esc(c.vi)}<br><span class="small muted">${esc(c.en)}</span></th><td>${esc(c.d?.[task]?.b1 || '')}</td><td>${esc(c.d?.[task]?.b2 || '')}</td></tr>`).join('')}</table></div>`;
  return `<section class="blk card"><h3>${esc(b.title || 'Tiêu chí chấm')}</h3>
    <details open><summary><b>Task 1 – Viết thư</b></summary>${tab('t1')}</details>
    <details><summary><b>Task 2 – Bài luận</b></summary>${tab('t2')}</details></section>`;
}

export function bindBlocks(root) {
  $$('[data-check]', root).forEach((btn) => btn.addEventListener('click', () => {
    const box = btn.closest('.quiz');
    let ok = 0, total = 0;
    $$('.qitem', box).forEach((q) => {
      total++;
      const a = Number(q.dataset.a);
      const picked = q.querySelector('input:checked');
      $$('.qopt', q).forEach((l, j) => { l.classList.toggle('right', j === a); l.classList.toggle('wrong', !!picked && Number(picked.value) === j && j !== a); });
      if (picked && Number(picked.value) === a) ok++;
      const why = q.querySelector('.qwhy'); if (why) why.hidden = false;
    });
    const sc = box.querySelector('.qscore'); if (sc) sc.textContent = `Đúng ${ok}/${total}`;
  }));
  $$('.olist', root).forEach((ol) => {
    ol.addEventListener('click', (e) => {
      const li = e.target.closest('li'); if (!li) return;
      if (e.target.closest('[data-up]') && li.previousElementSibling) ol.insertBefore(li, li.previousElementSibling);
      if (e.target.closest('[data-down]') && li.nextElementSibling) ol.insertBefore(li.nextElementSibling, li);
      $$('li', ol).forEach((x) => x.classList.remove('right', 'wrong'));
    });
  });
  $$('[data-check-order]', root).forEach((btn) => btn.addEventListener('click', () => {
    const box = btn.closest('.order');
    const lis = $$('.olist li', box);
    let ok = 0;
    lis.forEach((li, k) => { const r = Number(li.dataset.i) === k; li.classList.toggle('right', r); li.classList.toggle('wrong', !r); if (r) ok++; });
    box.querySelector('.qscore').textContent = ok === lis.length ? 'Chính xác!' : `Đúng vị trí ${ok}/${lis.length}`;
  }));
}
