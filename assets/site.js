'use strict';
(() => {
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const narrow = matchMedia('(max-width:760px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  // The standalone demos do not participate in portfolio page transitions.
  window.addEventListener('pageswap', event => {
    const target = event.activation?.entry?.url;
    if (event.viewTransition && target && new URL(target).pathname.includes('/cases/')) {
      event.viewTransition.skipTransition();
    }
  });
  const menu = one('.menu');
  const navigation = one('#primary');
  function setMenu(expand) {
    menu.hidden = !narrow.matches;
    menu.setAttribute('aria-expanded', String(expand));
    menu.setAttribute('aria-label', expand ? 'Закрыть меню' : 'Открыть меню');
    navigation.hidden = narrow.matches && !expand;
  }
  setMenu(false);
  narrow.addEventListener('change', () => setMenu(false));
  menu.addEventListener('click', () => setMenu(navigation.hidden));
  document.addEventListener('click', event => {
    if (!menu.hidden && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden && !navigation.hidden) {
      setMenu(false);
      menu.focus();
    }
  });
  one('.mast').addEventListener('focusout', event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(false);
  });

  function setupFilter(bar) {
    const buttons = all('[data-filter]', bar);
    const entries = all('#entries article');
    const names = buttons.map(button => button.dataset.filter);
    const fromURL = () => new URL(location.href).searchParams.get('group');
    function display(filter) {
      const current = names.includes(filter) ? filter : 'all';
      buttons.forEach(button => button.setAttribute('aria-pressed', String(current === button.dataset.filter)));
      entries.forEach(entry => {
        entry.hidden = current !== 'all' && entry.dataset.group !== current;
      });
      one('#count').textContent = 'Показано работ — ' + entries.filter(entry => !entry.hidden).length + ' из ' + entries.length;
    }
    bar.addEventListener('click', event => {
      const selected = event.target.closest('button');
      if (!selected || selected.getAttribute('aria-pressed') === 'true') return;
      const group = selected.dataset.filter;
      const url = new URL(location.href);
      if (group === 'all') url.searchParams.delete('group');
      else url.searchParams.set('group', group);
      url.hash = 'catalog';
      display(group);
      try { history.pushState(null, '', url); } catch { /* Local file preview may restrict history. */ }
    });
    window.addEventListener('popstate', () => display(fromURL()));
    bar.hidden = false;
    display(fromURL());
  }
  const filters = one('.filters');
  if (filters) setupFilter(filters);

  function setupBrief(form) {
    const direction = one('#direction');
    const chosen = new URL(location.href).searchParams.get('case');
    if ([...direction.options].some(o => o.value === chosen)) direction.value = chosen;
    const manual = one('#manual');
    const plain = one('#plain');
    const note = one('#notice');
    const fields = all('textarea', form).filter(field => !field.readOnly);
    function makeBrief() {
      const draft = fields.map(field => field.parentElement.firstChild.textContent.trim() + '\n' +
        (field.value.trim() || 'Нужно уточнить')).join('\n\n');
      return 'Бриф проекта\nНаправление — ' + direction.selectedOptions[0].textContent + '\n\n' + draft;
    }
    function validate() {
      const idea = fields[0];
      idea.setCustomValidity(idea.value.trim() ? '' : 'Коротко опишите задачу.');
      return form.reportValidity();
    }
    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('input', () => {
      fields[0].setCustomValidity('');
      note.textContent = '';
      manual.hidden = true;
      plain.value = '';
    });
    one('#copy').addEventListener('click', async () => {
      if (!validate()) return;
      const text = makeBrief();
      try {
        await navigator.clipboard.writeText(text);
        note.textContent = 'Бриф скопирован. Вставьте его в сообщение.';
        manual.hidden = true;
      } catch {
        note.textContent = 'Браузер ограничил доступ к буферу. Скопируйте выделенный текст или скачайте TXT.';
        plain.value = text;
        manual.hidden = false;
        plain.focus();
        plain.select();
      }
    });
    one('#download').addEventListener('click', () => {
      if (!validate()) return;
      const file = new Blob(['\uFEFF', makeBrief()], {type: 'text/plain;charset=utf-8'});
      const link = document.createElement('a');
      link.download = 'brief-nikita-ryabov.txt';
      link.href = URL.createObjectURL(file);
      form.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      note.textContent = 'Бриф подготовлен в формате TXT.';
    });
    one('#brief-actions').hidden = false;
  }
  const form = one('#builder');
  if (form) setupBrief(form);

  const engine = one('.engine');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const lightDevice = navigator.connection?.saveData ||
      navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  let stop = () => {};
  if (engine) {
    const control = one('.assemble');
    control.hidden = false;
    control.addEventListener('click', () => {
      const close = engine.dataset.state === 'open';
      engine.dataset.state = close ? 'closed' : 'open';
      one('span', control).textContent = close ? 'Разобрать' : 'Собрать';
    });
  }

  function enableMotion() {
    stop();
    if (reduced.matches || lightDevice || !('IntersectionObserver' in window)) return;
    const reveal = new IntersectionObserver(items => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add('reveal');
        reveal.unobserve(item.target);
      }
    }, {threshold:0.04});
    all('[data-reveal]').forEach(section => reveal.observe(section));
    stop = () => {
      reveal.disconnect();
      all('.reveal').forEach(section => section.classList.remove('reveal'));
    };
    if (!engine || !fine.matches || narrow.matches) return;
    const cleanup = stop;
    const parts = all('.part', engine);
    const intro = one('.intro');
    let frame = 0, visible = false, x = 0, y = 0, targetX = 0, targetY = 0;
    let gap = 0, targetGap = 0, spread = 26, offset = 0, height = 1;
    const queue = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(move);
    };
    function move() {
      frame = 0;
      if (!visible || document.hidden) return;
      const closed = engine.dataset.state === 'closed';
      const aimX = closed ? 0 : targetX, aimY = closed ? 0 : targetY;
      x += (aimX - x) * .115;
      y += (aimY - y) * .115;
      gap += (targetGap - gap) * .13;
      spread *= .918;
      parts.forEach((part,i) => {
        const amount = i - 1;
        const dx = (amount * x * 7) + (gap * amount * 20);
        const dy = (y * 5 + spread * -1 - 42 * gap) * amount;
        part.style.setProperty('--x', dx.toFixed(2) + 'px');
        part.style.setProperty('--y', dy.toFixed(2) + 'px');
      });
      if (Math.abs(aimX-x)+Math.abs(aimY-y)+Math.abs(targetGap-gap)>.002 || spread>.03) queue();
    }
    function scroll() {
      targetGap = engine.dataset.state === 'closed' ? 0 :
        Math.max(0, Math.min(1, (window.scrollY - offset) / height));
      queue();
    }
    function measure() {
      offset = intro.offsetTop;
      height = intro.offsetHeight * .74;
      scroll();
    }
    function pointer(event) {
      targetX = event.clientX / innerWidth * 2 - 1;
      targetY = event.clientY / innerHeight * 2 - 1;
      queue();
    }
    function reset() { targetX = targetY = 0; queue(); }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        engine.classList.add('follows');
        measure();
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    observer.observe(engine);
    const events = new AbortController();
    const opts = {signal:events.signal,passive:true};
    intro.addEventListener('pointermove',pointer,opts);
    intro.addEventListener('pointerleave',reset,opts);
    engine.addEventListener('click',scroll,opts);
    window.addEventListener('scroll',scroll,opts);
    window.addEventListener('resize',measure,opts);
    document.addEventListener('visibilitychange',queue,opts);
    stop = () => {
      cleanup();
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      engine.classList.remove('follows');
      parts.forEach(part => part.removeAttribute('style'));
    };
  }
  [reduced, narrow, fine].forEach(query => query.addEventListener('change',enableMotion));
  window.addEventListener('pagehide', () => stop());
  window.addEventListener('pageshow', event => { if (event.persisted) enableMotion(); });
  enableMotion();
})();

