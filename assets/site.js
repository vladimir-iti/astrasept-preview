// «Астра» — сайт: меню каталога, галерея, корзина (localStorage), кнопка «Редактировать» для админа.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Статическая копия (GitHub Pages): сайт лежит в подпапке, сервера нет — корзина и поиск берут данные из JSON
  const BASE = document.documentElement.dataset.base || '/';
  const STATIC = 'static' in document.documentElement.dataset;
  const allProducts = () => fetch(BASE + 'api/cart/all.json').then((r) => r.json());

  // ── Меню каталога ─────────────────────────────────────────
  const btn = $('[data-menu-btn]');
  const menu = $('[data-menu]');
  if (btn && menu) {
    const shade = $('[data-menu-shade]');
    const set = (open) => {
      menu.hidden = !open;
      if (shade) shade.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', () => set(menu.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
    document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) set(false); });
  }

  // ── Шапка: тень после прокрутки ──
  const head = $('[data-head]');
  if (head) {
    // верхняя строка прячется при прокрутке вниз и возвращается при прокрутке вверх;
    // на главной — только когда первый экран целиком ушёл под шапку
    const hero = $('.hero');
    const tuckFrom = () => hero ? hero.offsetTop + hero.offsetHeight - head.offsetHeight : 120;
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      head.classList.toggle('scrolled', y > 8);
      if (Math.abs(y - lastY) > 6) {
        head.classList.toggle('tuck', y > lastY && y > tuckFrom() && !$('[data-menu]:not([hidden])'));
        lastY = y;
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ── Преимущества во второй строке шапки: по одному, раз в 4 секунды ──
  const perks = $$('.perks span');
  if (perks.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      const cur = perks[i];
      i = (i + 1) % perks.length;
      cur.classList.replace('on', 'out');
      perks[i].classList.remove('out');
      perks[i].classList.add('on');
      setTimeout(() => cur.classList.remove('out'), 500);
    }, 4000);
  }

  // ── Согласие с cookie: показываем, пока посетитель не нажал «Хорошо» ──
  const ck = $('[data-cookie]');
  if (ck) {
    let ok = false;
    try { ok = localStorage.getItem('astra-cookie') === '1'; } catch { /* приватный режим */ }
    ck.hidden = ok;
    $('[data-cookie-ok]', ck).addEventListener('click', () => {
      try { localStorage.setItem('astra-cookie', '1'); } catch { /* приватный режим */ }
      ck.hidden = true;
    });
  }

  // ── Появление блоков при прокрутке (инфостраницы): по очереди, один раз.
  //    Проверяем положение по прокрутке, а не IntersectionObserver: так блок не останется невидимым,
  //    даже если браузер пропустит кадр (фоновая вкладка, быстрый прыжок по якорю). ──
  let pending = $$('.reveal');
  if (pending.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const check = () => {
      let i = 0;
      pending = pending.filter((el) => {
        if (el.getBoundingClientRect().top > innerHeight * 0.92) return true;
        el.style.transitionDelay = `${Math.min(i++, 5) * (el.closest('.steps') ? 180 : 80)}ms`;  // шаги — заметнее по очереди
        el.classList.add('in');
        return false;
      });
      if (!pending.length) { removeEventListener('scroll', check); removeEventListener('resize', check); }
    };
    addEventListener('scroll', check, { passive: true });
    addEventListener('resize', check);
    check();
  } else {
    pending.forEach((el) => el.classList.add('in'));
  }

  // ── «Скопировать реквизиты» ──
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const label = $('[data-copy-label]', b);
    // запасной способ — через скрытое поле (старые браузеры, запрет доступа к буферу)
    const legacy = () => {
      const t = document.createElement('textarea');
      t.value = b.dataset.copy;
      t.style.cssText = 'position:fixed;opacity:0';
      document.body.append(t);
      t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    };
    let ok = false;
    try { await navigator.clipboard.writeText(b.dataset.copy); ok = true; } catch { ok = legacy(); }
    b.classList.toggle('done', ok);
    if (label) label.textContent = ok ? 'Скопировано' : 'Не удалось — выделите вручную';
    setTimeout(() => { b.classList.remove('done'); if (label) label.textContent = 'Скопировать'; }, 2500);
  });

  // ── Карточка товара: заголовки «Описание» и «Характеристики» прилипают; когда прилипли — содержимое под ними
  //    растворяется. Высоту прилипшего заголовка передаём в CSS, чтобы короткое содержимое стояло ровно под ним ──
  const infoBox = $('.info');
  const heads = infoBox ? $$(':scope > section > h2', infoBox) : [];
  if (heads.length) {
    const mark = () => {
      // растворение — только когда содержимое действительно уходит под заголовок
      // (короткая колонка, которая ещё ждёт своей очереди, остаётся чёткой)
      heads.forEach((h) => {
        const body = h.nextElementSibling;
        h.classList.toggle('stuck', !!body && body.getBoundingClientRect().top < h.getBoundingClientRect().bottom - 1);
      });
    };
    const measure = () => {
      const h = heads[0];
      infoBox.style.setProperty('--head-stick', `${(parseFloat(getComputedStyle(h).top) || 0) + h.offsetHeight}px`);
      mark();
    };
    addEventListener('scroll', mark, { passive: true });
    addEventListener('resize', measure);
    measure();
  }

  // ── Поиск в статической копии: ищем по названию и артикулу в списке товаров ──
  const found = $('[data-search-results]');
  if (STATIC && found) {
    const q = (new URLSearchParams(location.search).get('q') || '').trim();
    if (q) {
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      allProducts().then((d) => {
        const hits = d.items.filter((p) => { const t = (p.name + ' ' + p.sku).toLowerCase(); return words.every((w) => t.includes(w)); });
        $('h1').textContent = `Поиск: «${q}»`;
        const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
        found.innerHTML = hits.length
          ? `<p class="count">Найдено: ${hits.length}</p><div class="grid">${hits.map((p) => `<article class="card">
              <a class="card-img" href="${esc(p.url)}" tabindex="-1" aria-hidden="true">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}</a>
              <h3 class="card-name"><a href="${esc(p.url)}">${esc(p.name)}</a></h3>
              <div class="card-foot"><span class="price">${esc(p.price_text)}</span><button class="add" type="button" data-add="${p.id}">В корзину</button></div>
            </article>`).join('')}</div>`
          : `<p>По запросу «${esc(q)}» ничего не нашлось. Попробуйте другое слово или <a href="${BASE}catalog/">посмотрите разделы каталога</a>.</p>`;
        render();
      });
    }
  }

  // ── Корзина: только id и количество; цены и названия сайт берёт актуальные при оформлении ──
  const KEY = 'astra-cart';
  const TTL = 30 * 24 * 3600 * 1000;
  const load = () => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!c.at || Date.now() - c.at > TTL) return { items: {}, at: Date.now() };
      return { items: c.items || {}, at: c.at };
    } catch { return { items: {}, at: Date.now() }; }
  };
  const save = (c) => { try { localStorage.setItem(KEY, JSON.stringify({ items: c.items, at: Date.now() })); } catch { /* приватный режим */ } };
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'товар' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'товара' : 'товаров');

  function render() {
    const c = load();
    const n = Object.values(c.items).reduce((a, b) => a + b, 0);
    $$('[data-cart-count]').forEach((el) => { el.hidden = n === 0; el.textContent = String(n); });
    const bar = $('[data-cart-bar]');
    if (bar) {
      bar.hidden = n === 0 || location.pathname.startsWith(BASE + 'cart');
      $('[data-cart-bar-text]', bar).textContent = `В корзине ${n} ${plural(n)}`;
    }
    // товар уже в корзине: вместо кнопки — счётчик «− N +», минус на единице убирает товар
    $$('[data-add]').forEach((b) => {
      const id = b.dataset.add;
      const q = c.items[id] || 0;
      let st = b.nextElementSibling;
      if (!st || !st.matches('[data-step]')) {
        st = document.createElement('div');
        st.className = 'step';
        st.dataset.step = id;
        st.setAttribute('role', 'group');
        st.innerHTML = '<button type="button" data-step-dec></button><label class="step-n"><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" data-step-n aria-label="Количество, шт."><span aria-hidden="true">шт.</span></label><button type="button" data-step-inc aria-label="Добавить ещё одну штуку">+</button>'
          + '<a class="step-cart" href="' + BASE + 'cart/" title="Перейти в корзину" aria-label="Перейти в корзину"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg></a>';
        b.after(st);
      }
      b.hidden = q > 0;
      st.hidden = q === 0;
      if (!q) return;
      const dec = $('[data-step-dec]', st);
      dec.textContent = q === 1 ? '×' : '−';
      dec.setAttribute('aria-label', q === 1 ? 'Убрать из корзины' : 'Убрать одну штуку');
      const n = $('[data-step-n]', st);
      if (document.activeElement !== n) n.value = String(q);  // не мешаем, пока человек печатает
      st.setAttribute('aria-label', `В корзине ${q} шт.`);
    });
  }
  // количество вручную: применяется по Enter или когда поле теряет фокус; 0 или пусто — убрать товар
  const setQty = (inp) => {
    const id = inp.closest('[data-step]').dataset.step;
    const c = load();
    const v = Math.min(parseInt(inp.value.replace(/\D/g, ''), 10) || 0, 999);
    if (v > 0) c.items[id] = v; else delete c.items[id];
    save(c);
    inp.blur();
    render();
    if (!v) inp.closest('[data-step]')?.previousElementSibling?.focus();
  };
  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-step-n]')) e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
  });
  document.addEventListener('keydown', (e) => {
    if (!e.target.matches('[data-step-n]')) return;
    if (e.key === 'Enter') { e.preventDefault(); setQty(e.target); }
    if (e.key === 'Escape') { e.target.value = String(load().items[e.target.closest('[data-step]').dataset.step] || ''); e.target.blur(); }
  });
  document.addEventListener('focusout', (e) => { if (e.target.matches('[data-step-n]')) setQty(e.target); });
  document.addEventListener('focusin', (e) => { if (e.target.matches('[data-step-n]')) e.target.select(); });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add], [data-step-dec], [data-step-inc]');
    if (!b) return;
    const c = load();
    const id = b.dataset.add || b.closest('[data-step]').dataset.step;
    const q = c.items[id] || 0;
    if (b.matches('[data-step-dec]')) { if (q <= 1) delete c.items[id]; else c.items[id] = q - 1; }
    else c.items[id] = Math.min(q + 1, 999);
    save(c);
    render();
    if (!b.matches('[data-step-dec]')) {  // корзина в шапке «подпрыгивает» — видно, куда ушёл товар
      const cl = $('.cart-link');
      if (cl) { cl.classList.remove('bump'); void cl.offsetWidth; cl.classList.add('bump'); }
    }
    // фокус остаётся на счётчике, а если товар убран — возвращается на кнопку
    const st = $(`[data-step="${id}"]`, b.closest('.card, .buy-act') || document);
    if (b.matches('[data-step-dec]') && !c.items[id]) st?.previousElementSibling?.focus();
    else if (b.matches('[data-add]')) $('[data-step-inc]', st)?.focus();
    if (!q && typeof window.ym === 'function' && window.TD_METRIKA) window.ym(window.TD_METRIKA, 'reachGoal', 'add_to_cart');
  });
  window.addEventListener('storage', (e) => { if (e.key === KEY) render(); });
  render();

  // ── Галерея: миниатюры листают главное фото, свайп листает миниатюры ──
  const gal = $('[data-gallery]');
  if (gal) {
    const main = $('.gal-main', gal);
    const thumbs = $$('[data-thumb]', gal);
    thumbs.forEach((t) => t.addEventListener('click', (e) => {
      e.preventDefault();
      main.scrollTo({ left: main.clientWidth * Number(t.dataset.thumb), behavior: 'smooth' });
    }));
    const prev = $('[data-gal-prev]', gal);
    const next = $('[data-gal-next]', gal);
    const count = $$('.gal-slide', gal).length;
    const go = (d) => main.scrollBy({ left: d * main.clientWidth, behavior: 'smooth' });
    prev?.addEventListener('click', () => go(-1));
    next?.addEventListener('click', () => go(1));
    const sync = () => {
      const i = Math.round(main.scrollLeft / main.clientWidth);
      thumbs.forEach((t, k) => t.setAttribute('aria-current', String(k === i)));
      if (prev) prev.disabled = i <= 0;
      if (next) next.disabled = i >= count - 1;
    };
    main.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    main.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        main.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * main.clientWidth, behavior: 'smooth' });
      }
    });
  }

  // ── Страница корзины и заявка ─────────────────────────────
  const cartEl = $('[data-cart]');
  if (cartEl) {
    const openedAt = Math.floor(Date.now() / 1000);
    const list = $('[data-cart-list]', cartEl);
    const totalEl = $('[data-cart-total]', cartEl);
    const form = $('[data-lead]', cartEl);
    const errEl = $('[data-lead-error]', cartEl);
    let products = [];
    let minOrder = 0;
    const kop = (x) => Math.round(x * 100) / 100;
    const fmt = (n) => n.toLocaleString('ru-RU', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      .replace(/\u00A0/g, '\u202F') + '\u00A0₽';
    // строка корзины: скидка за объём округляется до копеек, сумма строки = полная − скидка
    const line = (p, q) => {
      const full = kop(p.price * q);
      const disc = p.vol && q >= p.vol[0] ? kop(full * p.vol[1] / 100) : 0;
      return { full, disc, sum: kop(full - disc) };
    };
    const totals = (rows, items) => rows.filter((p) => p.price !== null)
      .reduce((t, p) => { const l = line(p, items[p.id]); return { sum: kop(t.sum + l.sum), disc: kop(t.disc + l.disc) }; }, { sum: 0, disc: 0 });
    // ИНН: 10 цифр у организации, 12 у ИП, с контрольными цифрами
    const innOk = (v) => {
      if (!/^(\d{10}|\d{12})$/.test(v)) return false;
      const d = v.split('').map(Number);
      const s = (w) => w.reduce((a, k, i) => a + k * d[i], 0) % 11 % 10;
      return v.length === 10 ? s([2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[9]
        : s([7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[10] && s([3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) === d[11];
    };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // метка скидки за объём, как на карточке товара; пока количество меньше порога — сколько штук осталось добрать
    const volTag = (p, q) => {
      if (!p.vol) return '';
      const [from, pct] = p.vol;
      const left = from - q;
      return `<span class="ci-vol"><span class="vol">−${String(pct).replace('.', ',')}% от ${from} шт.</span>`
        + (left > 0 ? ` <em>ещё ${left} шт. до скидки</em>` : ' <em class="on">скидка применена</em>') + '</span>';
    };

    function draw() {
      const items = load().items;
      const rows = products.filter((p) => items[p.id]);
      $('[data-cart-empty]', cartEl).hidden = rows.length > 0;
      $('[data-cart-full]', cartEl).hidden = rows.length === 0;
      list.innerHTML = rows.map((p) => `
        <li class="ci" data-id="${p.id}">
          <a class="ci-img" href="${esc(p.url)}">${p.thumb ? `<img src="${esc(p.thumb)}" alt="" width="72" height="72">` : '<span class="noimg"></span>'}</a>
          <div class="ci-main"><a href="${esc(p.url)}">${esc(p.name)}</a>${volTag(p, items[p.id])}<small>${p.price !== null ? (() => { const l = line(p, items[p.id]);
            return esc(fmt(l.sum)) + (l.disc ? ` (${fmt(kop(l.sum / items[p.id]))} за шт.)`
              : items[p.id] > 1 ? ` (${esc(p.price_text)} за шт.)` : ''); })() : esc(p.price_text)}</small></div>
          <div class="ci-qty" role="group" aria-label="Количество">
            <button type="button" data-dec aria-label="Меньше">−</button>
            <input value="${items[p.id]}" inputmode="numeric" aria-label="Количество" data-qty>
            <button type="button" data-inc aria-label="Больше">+</button>
          </div>
          <button class="ci-del" type="button" data-del aria-label="Удалить из корзины">Удалить</button>
        </li>`).join('');
      const priced = rows.filter((p) => p.price !== null);
      const t = totals(rows, items);
      const ask = rows.length - priced.length;
      totalEl.innerHTML = priced.length
        ? `Итого с НДС: <b>${fmt(t.sum)}</b><br><small class="vat">в том числе НДС 22%: ${fmt(kop(t.sum * 22 / 122))}${t.disc ? `, скидка за объём ${fmt(t.disc)}` : ''}</small>`
          + (ask ? `<br><small>и ещё ${ask} поз. — цену назовёт менеджер</small>` : '')
        : 'Цены назовёт менеджер после заявки';
      const left = kop(minOrder - t.sum);
      const minEl = $('[data-min-order]', cartEl);
      minEl.textContent = minOrder > 0 && left > 0 ? `Минимальный заказ — ${fmt(minOrder)}. Добавьте товаров ещё на ${fmt(left)}.` : '';
      $('[data-lead-send]', form).setAttribute('aria-disabled', String(minOrder > 0 && left > 0));
      render();
    }

    function setQty(id, q) {
      const c = load();
      if (q <= 0) delete c.items[id]; else c.items[id] = Math.min(q, 999);
      save(c);
      draw();
    }
    list.addEventListener('click', (e) => {
      const li = e.target.closest('[data-id]');
      if (!li) return;
      const id = li.dataset.id;
      const q = load().items[id] || 0;
      if (e.target.closest('[data-inc]')) setQty(id, q + 1);
      if (e.target.closest('[data-dec]')) setQty(id, Math.max(1, q - 1));
      if (e.target.closest('[data-del]')) setQty(id, 0);
    });
    list.addEventListener('change', (e) => {
      if (!e.target.matches('[data-qty]')) return;
      setQty(e.target.closest('[data-id]').dataset.id, Math.max(1, parseInt(e.target.value, 10) || 1));
    });

    const ids = Object.keys(load().items);
    if (!ids.length) { draw(); } else {
      (STATIC
        ? allProducts().then((d) => ({ ...d, items: d.items.filter((p) => ids.includes(String(p.id))) }))
        : fetch('/api/cart/?ids=' + ids.join(','), { headers: { Accept: 'application/json' } }).then((r) => r.json()))
        .then((d) => {
          products = d.items;
          minOrder = Number(d.min_order) || 0;
          // товары, снятые с продажи, из корзины убираем
          const c = load();
          Object.keys(c.items).forEach((id) => { if (!products.some((p) => String(p.id) === id)) delete c.items[id]; });
          save(c);
          draw();
        })
        .catch(() => { totalEl.textContent = 'Не удалось загрузить корзину — обновите страницу.'; $('[data-cart-full]', cartEl).hidden = false; });
    }

    // маска телефона: +7 (999) 123-45-67; 8 и 7 в начале понимаем как код России
    const phone = $('[data-phone]', form);
    const digits = (v) => { let d = v.replace(/\D/g, ''); if (d[0] === '8' || d[0] === '7') d = d.slice(1); return d.slice(0, 10); };
    const mask = (d) => '+7' + (d.length ? ' (' + d.slice(0, 3) : '') + (d.length >= 3 ? ') ' + d.slice(3, 6) : '')
      + (d.length >= 6 ? '-' + d.slice(6, 8) : '') + (d.length >= 8 ? '-' + d.slice(8, 10) : '');
    phone.addEventListener('input', () => { phone.value = mask(digits(phone.value)); });
    phone.addEventListener('focus', () => { if (!phone.value) phone.value = '+7 '; });

    const fail = (msg, field) => {
      errEl.textContent = msg;
      errEl.hidden = false;
      if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      $$('[aria-invalid]', form).forEach((f) => f.removeAttribute('aria-invalid'));
      const fd = new FormData(form);
      if (!String(fd.get('name')).trim()) return fail('Укажите имя.', form.name);
      if (digits(String(fd.get('phone'))).length !== 10) return fail('Укажите телефон полностью: +7 и 10 цифр.', phone);
      const email = String(fd.get('email')).trim();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Проверьте почту — в адресе ошибка.', form.email);
      const inn = String(fd.get('inn') || '').replace(/\s/g, '');
      if (!innOk(inn)) return fail('Проверьте ИНН: 10 цифр у организации или 12 у ИП.', form.inn);
      if (!form.consent.checked) return fail('Нужно согласие на обработку персональных данных.', form.consent);

      const items = load().items;
      const rows = products.filter((p) => items[p.id]);
      if (!rows.length) return fail('Корзина пуста.');
      const t = totals(rows, items);
      if (minOrder > 0 && t.sum < minOrder) return fail(`Минимальная сумма заказа — ${fmt(minOrder)}.`);
      const order = rows.map((p, i) => {
        const l = p.price !== null ? line(p, items[p.id]) : null;
        return `${i + 1}. ${p.name}${p.sku ? ` (арт. ${p.sku})` : ''} — ${items[p.id]} шт. × ${p.price_text}`
          + (l ? ` = ${fmt(l.sum)}${l.disc ? ` (скидка ${p.vol[1]}%)` : ''}` : '') + `\n   ${location.origin}${p.url}`;
      }).join('\n');
      const priced = rows.filter((p) => p.price !== null);
      const fields = {
        name: String(fd.get('name')).trim(),
        phone: mask(digits(String(fd.get('phone')))),
        email,
        company: String(fd.get('company') || '').trim(),
        'ИНН': inn,
        comment: String(fd.get('comment')).trim(),
        'Состав заказа': order,
        'Итого с НДС': priced.length ? fmt(t.sum) + (priced.length < rows.length ? ` + ${rows.length - priced.length} поз. по запросу` : '') : 'по запросу',
        'Скидка за объём': t.disc ? fmt(t.disc) : '',
        consent: 'да',
      };
      Object.keys(fields).forEach((k) => { if (fields[k] === '') delete fields[k]; });
      const btn = $('[data-lead-send]', form);
      btn.disabled = true;
      btn.textContent = 'Отправляем…';
      try {
        const meta = window.genobizForms ? await window.genobizForms.meta() : {};
        const res = await fetch(cartEl.dataset.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ site: cartEl.dataset.site, page_url: location.href, website: String(fd.get('website') || ''), form_ts: openedAt, fields, meta }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || 'Сервис заявок не ответил');
        save({ items: {} });
        render();
        $('[data-cart-full]', cartEl).hidden = true;
        $('[data-lead-done]', cartEl).hidden = false;
        $('[data-lead-number]', cartEl).textContent = data.number ? `Номер заявки: ${data.number}.` : '';
        if (typeof window.ym === 'function' && window.TD_METRIKA) window.ym(window.TD_METRIKA, 'reachGoal', 'lead_submit');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        fail(`Заявка не отправилась: ${err.message}. Попробуйте ещё раз или позвоните нам.`);
        btn.disabled = false;
        btn.textContent = 'Отправить заявку';
      }
    });
  }

  // ── Первый экран: отрасли. Смену ведёт полоска времени на активной вкладке (CSS-анимация): закончилась — следующая.
  // Наведение и фокус ставят анимацию на паузу; при «меньше движения» автосмены нет, только по нажатию.
  // высота шапки — в CSS: первый экран главной занимает ровно остаток окна
  const topBar = $('.head');
  if (topBar && $('.hero')) {
    const setHead = () => document.documentElement.style.setProperty('--head-h', topBar.getBoundingClientRect().height + 'px');
    setHead();
    addEventListener('resize', setHead);
  }
  const ind = $('[data-ind]');
  if (ind) {
    const slides = $$('.ind-slide', ind);
    const tabs = $$('[data-ind-go]', ind);
    const load = (el) => $$('[data-srcset], [data-src]', el).forEach((n) => {
      if (n.dataset.srcset) { n.srcset = n.dataset.srcset; delete n.dataset.srcset; }
      if (n.dataset.src) { n.src = n.dataset.src; delete n.dataset.src; }
    });
    let cur = 0;
    const go = (i) => {
      cur = (i + slides.length) % slides.length;
      load(slides[cur]);
      load(slides[(cur + 1) % slides.length]);   // следующее фото грузим заранее, чтобы смена была без рывка
      slides.forEach((el, k) => el.classList.toggle('on', k === cur));
      tabs.forEach((el, k) => {
        el.classList.toggle('on', k === cur);
        if (k === cur) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
      });
    };
    tabs.forEach((el, k) => el.addEventListener('click', () => go(k)));
    ind.addEventListener('animationend', (e) => { if (e.animationName === 'ind-fill') go(cur + 1); });
    // второе фото подгружаем после полной загрузки страницы, чтобы оно не мешало первому экрану
    const warm = () => setTimeout(() => load(slides[1]), 1200);
    if (document.readyState === 'complete') warm(); else addEventListener('load', warm, { once: true });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ind.classList.add('auto');
  }

  // ── «Редактировать» видно только тому, кто вошёл в админку (флаг без секретов) ──
  if (document.cookie.split('; ').includes('td_ed=1')) $$('[data-edit-link]').forEach((a) => { a.hidden = false; });
})();
