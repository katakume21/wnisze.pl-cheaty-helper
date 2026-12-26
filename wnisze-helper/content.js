(() => {
  if (window.__wniszeHelperInstalled) return;
  window.__wniszeHelperInstalled = true;

  const style = document.createElement('style');
  style.id = 'wnisze-helper-style';
  style.textContent = `
    #wnisze-helper{position:fixed;right:18px;bottom:18px;z-index:2147483647;width:min(370px,calc(100vw - 36px));box-sizing:border-box;background:#15191f;color:#f4f6f8;border:1px solid #3b4653;border-radius:12px;padding:14px;box-shadow:0 8px 30px #0007;font:13px/1.45 system-ui,sans-serif}
    #wnisze-helper *{box-sizing:border-box}
    #wnisze-helper .wh-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
    #wnisze-helper .wh-title{font-weight:700;font-size:14px}
    #wnisze-helper .wh-status{color:#9fb0c2;font-size:11px}
    #wnisze-helper .wh-question{white-space:pre-wrap;overflow-wrap:anywhere;max-height:120px;overflow:auto;margin:8px 0 12px;color:#fff}
    #wnisze-helper .wh-actions{display:flex;gap:8px;flex-wrap:wrap}
    #wnisze-helper button{border:0;border-radius:7px;padding:8px 10px;cursor:pointer;font-weight:650}
    #wnisze-helper .wh-search{background:#b8f36b;color:#17200e}
    #wnisze-helper .wh-copy,#wnisze-helper .wh-close{background:#303944;color:#fff}
    #wnisze-helper .wh-close{padding:4px 8px}
    #wnisze-helper .wh-note{color:#aab5c1;font-size:11px;margin-top:9px}
  `;
  document.documentElement.appendChild(style);

  const panel = document.createElement('section');
  panel.id = 'wnisze-helper';
  panel.innerHTML = `
    <div class="wh-head">
      <div><div class="wh-title">Wnisze – pomocnik</div><div class="wh-status">Szukam pytania…</div></div>
      <button class="wh-close" type="button" aria-label="Zamknij">×</button>
    </div>
    <div class="wh-question">Nie wykryto jeszcze pytania.</div>
    <div class="wh-actions">
      <button class="wh-search" type="button">Szukaj odpowiedzi</button>
      <button class="wh-copy" type="button">Kopiuj pytanie</button>
    </div>
    <div class="wh-note">Wyszukiwanie otwiera publiczne wyniki Google w nowej karcie. Nie pobiera ukrytych odpowiedzi ani nie wysyła odpowiedzi do gry.</div>
  `;
  document.documentElement.appendChild(panel);

  const statusEl = panel.querySelector('.wh-status');
  const questionEl = panel.querySelector('.wh-question');
  let currentQuestion = '';
  let lastQuestion = '';

  function visible(el) {
    if (!el || !el.getClientRects().length) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) !== 0;
  }
  function findQuestion() {
    const selectors = ['[data-testid*="question" i]','[class*="question" i]','main h1','main h2','main [role="heading"]'];
    const found = [];
    for (const selector of selectors) {
      document.querySelectorAll(selector).forEach(el => {
        if (panel.contains(el) || !visible(el)) return;
        const t = (el.innerText || el.textContent || '').trim();
        if (t.length >= 15 && t.length <= 500 && !/^Pytanie\\s+\\d+/i.test(t)) found.push(t);
      });
    }
    return [...new Set(found)].sort((a,b) => a.length-b.length)[0] || '';
  }
  function update() {
    if (!panel.isConnected) return;
    const q = findQuestion();
    if (q) {
      currentQuestion = q;
      if (q !== lastQuestion) questionEl.textContent = lastQuestion = q;
      statusEl.textContent = 'Wykryto pytanie';
    } else {
      currentQuestion = '';
      statusEl.textContent = 'Czekam na pytanie…';
    }
  }
  let scheduled = false;
  const observer = new MutationObserver(records => {
    if (records.every(r => panel.contains(r.target) || r.target === panel)) return;
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; update(); }, 250);
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});

  panel.querySelector('.wh-search').addEventListener('click', () => {
    if (!currentQuestion) { statusEl.textContent = 'Brak pytania do wyszukania'; return; }
    const query = currentQuestion + ' postaraj sie odpowiedzieć jak najbardziej niszowo i podaj tylko 5 odpowiedzi od najbardziej niszowej do najbardziej oczywistej w tabeli';
    window.open('https://www.google.com/search?q=' + encodeURIComponent(query), '_blank', 'noopener');
  });
  panel.querySelector('.wh-copy').addEventListener('click', async () => {
    if (!currentQuestion) { statusEl.textContent = 'Brak pytania do skopiowania'; return; }
    try { await navigator.clipboard.writeText(currentQuestion); statusEl.textContent = 'Skopiowano pytanie'; }
    catch { statusEl.textContent = 'Nie udało się skopiować'; }
  });
  panel.querySelector('.wh-close').addEventListener('click',() => {observer.disconnect();panel.remove();style.remove();});
  update();
})();