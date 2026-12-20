/* ============================================================
   BAG.CRAFT — логика магазина
   Требования самостоятельной работы помечены: [ФОРМА], [JS-ОБРАБОТКА],
   [КОРЗИНА], [ВАЛИДАЦИЯ], [МАТЕМАТИКА], [УСЛОВИЯ]
   ============================================================ */

/* === ХРАНИЛИЩЕ (симуляция базы данных через localStorage) === */
const ADMIN_PASS = 'admin123';

function lsGet(key, def) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? def : v; }
    catch (e) { return def; }
}
function lsSet(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

const DEFAULT_TYPES = [
    { id: 't1', name: 'Шоперы' },
    { id: 't2', name: 'Фермуары' },
    { id: 't3', name: 'Кошельки' },
    { id: 't4', name: 'Кроссбоди' }
];

const DEFAULT_PRODUCTS = [
    { id: 1, name: 'Шопер «Луговой»', type: 't1', price: 1500, material: 'Лён, хлопковая подкладка', desc: 'Вместительный шопер для прогулок и учёбы: ручная строчка, усиленные ручки.', available: true, photos: [] },
    { id: 2, name: 'Фермуар «Персик»', type: 't2', price: 2200, material: 'Хлопок, металлический фермуар', desc: 'Маленькая сумочка с застёжкой-поцелуйчиком. Торгуется на вечер.', available: true, photos: [] },
    { id: 3, name: 'Кошелёк «Облачко»', type: 't3', price: 900, material: 'Плотный хлопок, молния', desc: 'Компактный кошелёк на молнии, помещаются карты и мелочь.', available: false, photos: [] },
    { id: 4, name: 'Кроссбоди «Сиреневый вечер»', type: 't4', price: 2800, material: 'Вельвет, кожаный ремешок', desc: 'Сумка через плечо с регулируемым ремнём и кармашком на молнии.', available: true, photos: [] }
];

const DEFAULT_COLORS = [
    { id: 'c1', name: 'Кремовый', hex: '#F5EFE0', available: true },
    { id: 'c2', name: 'Пудровая роза', hex: '#F3C6C0', available: true },
    { id: 'c3', name: 'Шалфей', hex: '#A8BFA8', available: true },
    { id: 'c4', name: 'Горчица', hex: '#E8B84B', available: true },
    { id: 'c5', name: 'Бордо', hex: '#7D2E33', available: false },
    { id: 'c6', name: 'Джинс', hex: '#5C7291', available: false }
];

const getProducts = () => lsGet('bag_products', DEFAULT_PRODUCTS);
const saveProducts = p => lsSet('bag_products', p);
const getTypes = () => lsGet('bag_types', DEFAULT_TYPES);
const saveTypes = t => lsSet('bag_types', t);
const getColors = () => lsGet('bag_colors', DEFAULT_COLORS);
const saveColors = c => lsSet('bag_colors', c);
const getOrders = () => lsGet('bag_orders', []);
const saveOrders = o => lsSet('bag_orders', o);
const getCart = () => lsGet('bag_cart', []);
const saveCart = c => lsSet('bag_cart', c);

/* === ОБЩЕЕ === */
function esc(s) {
    return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function productPhoto(p) { return (p && p.photos && p.photos.length) ? p.photos[0] : null; }

/* Сжатие картинки перед сохранением: canvas + Math.min [МАТЕМАТИКА] */
function compressImage(file, maxSide) {
    return new Promise((resolve, reject) => {
        if (!file) return reject('нет файла');
        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
                const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
                const c = document.createElement('canvas');
                c.width = w; c.height = h;
                c.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(c.toDataURL('image/jpeg', 0.75));
            };
            img.onerror = () => reject('не удалось прочитать картинку');
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

function showToast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

function updateCartBadge() {
    const el = document.getElementById('cartCount');
    if (el) el.textContent = getCart().reduce((s, i) => s + (i.qty || 1), 0);
}

/* Фон сайта: пользовательская картинка с кремовой вуалью сверху */
function applyBg() {
    const bg = lsGet('bag_bg', null);
    document.body.style.setProperty('--bg-image', bg ? 'url(' + bg + ')' : 'none');
}
applyBg();

/* ============================================================
   ГЛАВНАЯ: каталог + модалка товара
   ============================================================ */
function renderCatalog() {
    const grid = document.getElementById('catalogGrid');
    if (!grid) return;
    const products = getProducts();
    if (!products.length) { grid.innerHTML = '<p class="empty-note">Каталог пока пуст — загляните позже 🌼</p>'; return; }
    grid.innerHTML = products.map(p => {
        const photo = productPhoto(p);
        return `
        <div class="product-card" onclick="showProduct(${p.id})">
            <div class="product-photo">
                ${p.available ? '' : '<span class="sold-tag">Скоро будет</span>'}
                ${photo ? '<img src="' + photo + '" alt="' + esc(p.name) + '">' : '👜'}
            </div>
            <h3>${esc(p.name)}</h3>
            <div class="price">${p.price} ₽ <small>${p.available ? '' : '· закончился'}</small></div>
            <button class="btn-primary" style="width:100%" ${p.available ? '' : 'disabled'}
                onclick="event.stopPropagation(); addToCartCatalog(${p.id})">В корзину</button>
        </div>`;
    }).join('');
}

let modalProductId = null, modalPhotoIdx = 0;

function showProduct(id) {
    const p = getProducts().find(x => x.id === id);
    if (!p) return;
    modalProductId = id; modalPhotoIdx = 0;
    renderModal(p);
    document.getElementById('productModal').classList.add('open');
}
function closeModal() { document.getElementById('productModal').classList.remove('open'); }

function renderModal(p) {
    const photos = p.photos || [];
    const main = photos.length ? photos[modalPhotoIdx] : null;
    const m = document.getElementById('modalBody');
    m.innerHTML = `
        <div class="modal-photo">${main ? '<img src="' + main + '">' : '👜'}</div>
        ${photos.length > 1 ? '<div class="thumbs">' + photos.map((ph, i) =>
            `<div class="th ${i === modalPhotoIdx ? 'sel' : ''}" onclick="modalPhotoIdx=${i}; renderModal(getProducts().find(x=>x.id===${p.id}))"><img src="${ph}"></div>`).join('') + '</div>' : ''}
        <h2>${esc(p.name)}</h2>
        <div class="m-price">${p.price} ₽</div>
        <div class="m-label">Материал</div><p>${esc(p.material) || '—'}</p>
        <div class="m-label">Описание</div><p>${esc(p.desc) || 'Авторская работа, единственный экземпляр.'}</p>
        ${p.available
            ? '<button class="btn-primary" style="margin-top:1rem" onclick="addToCartCatalog(' + p.id + '); closeModal()">В корзину</button>'
            : '<p style="margin-top:1rem;font-weight:700;color:var(--muted)">Закончился, но скоро будет 🌤️</p>'}`;
}

function addToCartCatalog(id) {
    const p = getProducts().find(x => x.id === id);
    if (!p || !p.available) return;
    const cart = getCart();
    const same = cart.find(i => i.kind === 'catalog' && i.productId === id);
    if (same) same.qty = (same.qty || 1) + 1;
    else cart.push({ kind: 'catalog', productId: id, name: p.name, price: p.price, qty: 1, thumb: productPhoto(p) });
    saveCart(cart);
    updateCartBadge();
    showToast('«' + p.name + '» в корзине 🧺');
}

/* ============================================================
   КОНСТРУКТОР
   ============================================================ */
let cfg = { modelId: null, decor: 'none', colorId: null, clasp: 'none', strap: 'none', refs: [], sketch: null };

function renderModels() {
    const box = document.getElementById('modelOptions');
    if (!box) return;
    const types = getTypes(), products = getProducts();
    let html = '';
    types.forEach(t => {
        const group = products.filter(p => p.type === t.id);
        if (!group.length) return;
        html += `<div class="model-type-title">${esc(t.name)}</div><div class="model-options">`;
        group.forEach(p => {
            const photo = productPhoto(p);
            html += `
            <div class="model-option ${p.available ? '' : 'disabled'} ${cfg.modelId === p.id ? 'selected' : ''}"
                 data-id="${p.id}" onclick="${p.available ? `selectModel(${p.id})` : `showToast('Закончился, но скоро будет 🌤️')`}">
                <div class="model-thumb">${photo ? '<img src="' + photo + '">' : '👜'}</div>
                <strong>${esc(p.name)}</strong>
                <div class="m-price">${p.price} ₽</div>
                ${p.available ? '' : '<div class="sold-note">скоро будет</div>'}
            </div>`;
        });
        html += '</div>';
    });
    box.innerHTML = html || '<p class="empty-note">Товаров пока нет — автор ещё не добавил модели.</p>';
}

function selectModel(id) {
    cfg.modelId = id;
    renderModels();
    const p = getProducts().find(x => x.id === id);
    document.getElementById('materialSection').style.display = 'block';
    document.getElementById('chosenModel').textContent = p ? p.name : '';
    renderColors();
    updateTotal();
    document.getElementById('materialSection').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderColors() {
    const palette = document.getElementById('colorPalette');
    if (!palette) return;
    const colors = getColors();
    palette.innerHTML = colors.map(c =>
        `<div class="color-swatch ${c.available ? '' : 'out'} ${cfg.colorId === c.id ? 'selected' : ''}"
              style="background:${c.hex}" title="${esc(c.name)}"
              onclick="${c.available ? `selectColor('${c.id}')` : `showToast('Цвет «${esc(c.name)}» закончился, но скоро будет 🌤️')`}"></div>`
    ).join('');
    palette.innerHTML += `<div class="color-name" id="colorName">Выберите цвет ткани${cfg.colorId ? ' — ' + esc((getColors().find(c => c.id === cfg.colorId) || {}).name || '') : ''}</div>`;
}

function selectColor(id) {
    cfg.colorId = id;
    renderColors();
    document.getElementById('decorSection').style.display = 'block';
    document.getElementById('hardwareSection').style.display = 'block';
    updateTotal();
}

function initDecor() {
    document.querySelectorAll('input[name="decor"]').forEach(r => {
        r.addEventListener('change', e => {
            cfg.decor = e.target.value;
            document.getElementById('sketchBlock').style.display = (cfg.decor === 'embroidery' || cfg.decor === 'knitting') ? 'block' : 'none';
            updateTotal();
        });
    });
}

function initHardware() {
    ['claspSelect', 'strapSelect'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', e => {
            cfg[id.replace('Select', '')] = e.target.value;
            updateTotal();
        });
    });
}

/* --- Рисовалка эскиза --- */
let sketchUndo = [], brushColor = '#7D2E33', brushSize = 6, sketchDirty = false, sketchBase = null;

function initSketch() {
    const canvas = document.getElementById('sketchCanvas');
    if (!canvas) return;
    canvas.width = 520; canvas.height = 320;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    sketchUndo = [];

    const dots = document.querySelectorAll('.sketch-tools .dot');
    dots.forEach(d => d.addEventListener('click', () => {
        dots.forEach(x => x.classList.remove('sel'));
        d.classList.add('sel');
        brushColor = d.dataset.c;
    }));
    document.getElementById('brushSize')?.addEventListener('input', e => brushSize = +e.target.value);
    document.getElementById('eraserBtn')?.addEventListener('click', () => {
        dots.forEach(x => x.classList.remove('sel'));
        brushColor = '#FFFDF8';
        document.querySelector('.sketch-tools .dot')?.classList.add('sel');
    });
    document.getElementById('undoBtn')?.addEventListener('click', () => {
        const prev = sketchUndo.pop();
        if (prev) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0); img.src = prev; sketchDirty = true; }
    });
    document.getElementById('clearBtn')?.addEventListener('click', () => {
        sketchUndo.push(canvas.toDataURL());
        ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        sketchBase = null; sketchDirty = false;
        document.getElementById('sketchFile').value = '';
    });
    document.getElementById('sketchFile')?.addEventListener('change', e => {
        const f = e.target.files[0];
        if (!f) return;
        compressImage(f, 700).then(url => {
            const img = new Image();
            img.onload = () => {
                sketchUndo.push(canvas.toDataURL());
                ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
                const s = Math.min(canvas.width / img.width, canvas.height / img.height); /* [МАТЕМАТИКА] */
                ctx.drawImage(img, (canvas.width - img.width * s) / 2, (canvas.height - img.height * s) / 2, img.width * s, img.height * s);
                sketchBase = url; sketchDirty = false;
            };
            img.src = url;
        });
    });

    let drawing = false;
    const pos = ev => {
        const r = canvas.getBoundingClientRect();
        const t = ev.touches ? ev.touches[0] : ev;
        return [ (t.clientX - r.left) * canvas.width / r.width, (t.clientY - r.top) * canvas.height / r.height ];
    };
    const start = ev => { ev.preventDefault(); drawing = true; sketchUndo.push(canvas.toDataURL()); if (sketchUndo.length > 25) sketchUndo.shift(); sketchDirty = true; draw(ev); };
    const move = ev => { if (drawing) { ev.preventDefault(); draw(ev); } };
    const end = () => { drawing = false; };
    const draw = ev => {
        const [x, y] = pos(ev);
        ctx.strokeStyle = brushColor;
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.01, y + 0.01); ctx.stroke();
    };
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
}

/* --- Референсы сумки (до 4 фото) --- */
function initRefs() {
    const input = document.getElementById('refInput');
    if (!input) return;
    input.addEventListener('change', async () => {
        for (const f of input.files) {
            if (cfg.refs.length >= 4) { showToast('Не больше 4 референсов 🙂'); break; }
            try { cfg.refs.push(await compressImage(f, 500)); } catch (e) { showToast('Не удалось загрузить фото'); }
        }
        input.value = '';
        renderRefs();
    });
    renderRefs();
}
function renderRefs() {
    const box = document.getElementById('refGrid');
    if (!box) return;
    box.innerHTML = cfg.refs.map((r, i) =>
        `<div class="ref-item"><img src="${r}"><button class="rm" onclick="cfg.refs.splice(${i},1);renderRefs()">✕</button></div>`
    ).join('');
}

/* --- Расчёт цены: условные операторы + математика --- */
function updateTotal() { /* [УСЛОВИЯ] [МАТЕМАТИКА] */
    const p = getProducts().find(x => x.id === cfg.modelId);
    let total = p ? p.price : 0;
    if (cfg.decor === 'embroidery') total += 500;
    else if (cfg.decor === 'knitting') total += 700;
    if (cfg.clasp === 'fermuar') total += 200;
    else if (cfg.clasp === 'zipper') total += 100;
    if (cfg.strap === 'leather') total += 300;
    else if (cfg.strap === 'chain') total += 450;
    total = Math.round(total); /* [МАТЕМАТИКА] */
    const el = document.getElementById('totalPrice');
    if (el) el.textContent = total;
    const btn = document.getElementById('addToCartBtn');
    if (btn) btn.disabled = !(cfg.modelId && cfg.colorId);
}

function initConstructor() {
    renderModels();
    initDecor();
    initHardware();
    initSketch();
    initRefs();

    document.getElementById('bagConstructor')?.addEventListener('submit', e => {
        e.preventDefault(); /* [ФОРМА] [JS-ОБРАБОТКА] */
        if (!cfg.modelId || !cfg.colorId) { showToast('Выберите модель и цвет ткани 🙈'); return; }
        const p = getProducts().find(x => x.id === cfg.modelId);
        let sketch = null;
        const canvas = document.getElementById('sketchCanvas');
        if ((cfg.decor === 'embroidery' || cfg.decor === 'knitting') && canvas) {
            if (sketchDirty || sketchBase) sketch = canvas.toDataURL('image/jpeg', 0.7);
        }
        const total = parseInt(document.getElementById('totalPrice').textContent, 10);
        const colors = getColors();
        const color = colors.find(c => c.id === cfg.colorId);
        const cart = getCart();
        cart.push({
            kind: 'custom', productId: cfg.modelId, name: p.name, price: total, qty: 1,
            thumb: productPhoto(p), sketch, refs: cfg.refs.slice(),
            config: {
                decor: cfg.decor, color: color ? color.name : '', clasp: cfg.clasp, strap: cfg.strap
            }
        });
        saveCart(cart);
        updateCartBadge();
        showToast('Ваш эскиз добавлен в корзину ✨');
        setTimeout(() => window.location.href = 'cart.html', 700);
    });
}

/* ============================================================
   КОРЗИНА + ОФОРМЛЕНИЕ
   ============================================================ */
function renderCart() {
    const box = document.getElementById('cartItems');
    if (!box) return;
    const cart = getCart();
    if (!cart.length) {
        box.innerHTML = '<p class="empty-note">Корзина пуста. Самое время собрать свою сумку ☁️</p>';
        const t = document.getElementById('cartTotal'); if (t) t.textContent = '0 ₽';
        const b = document.getElementById('checkoutBtn'); if (b) b.disabled = true;
        return;
    }
    box.innerHTML = cart.map((item, idx) => {
        const cfgText = item.kind === 'custom'
            ? `Декор: ${item.config.decor === 'embroidery' ? 'вышивка' : item.config.decor === 'knitting' ? 'вязаные элементы' : 'без декора'} · Цвет: ${esc(item.config.color)} · Застёжка: ${item.config.clasp === 'fermuar' ? 'фермуар' : item.config.clasp === 'zipper' ? 'молния' : 'без'} · Ремешок: ${item.config.strap === 'leather' ? 'кожаный' : item.config.strap === 'chain' ? 'цепочка' : 'без'}`
            : 'Готовая работа из каталога';
        return `
        <div class="cart-item">
            <div class="cart-thumb">${item.sketch ? '<img src="' + item.sketch + '">' : item.thumb ? '<img src="' + item.thumb + '">' : (item.refs && item.refs.length ? '<img src="' + item.refs[0] + '">' : '👜')}</div>
            <div class="cart-item-info">
                <h4>${esc(item.name)}</h4>
                <p>${cfgText}</p>
                ${item.sketch ? '<p>эскиз вышивки прилагается ✏️</p>' : ''}
                ${item.refs && item.refs.length ? '<p>референсов: ' + item.refs.length + '</p>' : ''}
            </div>
            <div class="qty-controls">
                <button onclick="changeQty(${idx},-1)">−</button><span>${item.qty || 1}</span>
                <button onclick="changeQty(${idx},1)">+</button>
            </div>
            <strong style="min-width:80px;text-align:right">${item.price * (item.qty || 1)} ₽</strong>
            <button class="btn-danger" onclick="removeFromCart(${idx})">✕</button>
        </div>`;
    }).join('');
    const total = cart.reduce((s, i) => s + i.price * (i.qty || 1), 0); /* [МАТЕМАТИКА] */
    document.getElementById('cartTotal').textContent = total + ' ₽';
    const b = document.getElementById('checkoutBtn'); if (b) b.disabled = false;
}

function changeQty(idx, d) {
    const cart = getCart();
    cart[idx].qty = Math.max(1, (cart[idx].qty || 1) + d); /* [МАТЕМАТИКА] */
    saveCart(cart); renderCart(); updateCartBadge();
}
function removeFromCart(idx) {
    const cart = getCart();
    cart.splice(idx, 1);
    saveCart(cart); renderCart(); updateCartBadge();
}

/* Валидация формы оформления [ВАЛИДАЦИЯ] */
function validateCheckout() {
    const name = document.getElementById('customerName');
    const phone = document.getElementById('customerPhone');
    const email = document.getElementById('customerEmail');
    const addr = document.getElementById('customerAddress');
    let ok = true;
    [name, phone, addr].forEach(f => { f.classList.remove('invalid'); });

    if (name.value.trim().length < 2) { name.classList.add('invalid'); ok = false; }

    const digits = phone.value.replace(/\D/g, ''); /* [МАТЕМАТИКА] */
    if (digits.length < 10 || digits.length > 11) { phone.classList.add('invalid'); ok = false; }

    if (email.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) { email.classList.add('invalid'); ok = false; }

    if (addr.value.trim().length < 5) { addr.classList.add('invalid'); ok = false; }

    if (!ok) showToast('Проверьте выделенные поля 🙈');
    return ok;
}

function checkout() {
    if (!validateCheckout()) return false;
    const cart = getCart();
    if (!cart.length) { showToast('Корзина пуста'); return false; }

    const num = 'SK-' + Math.floor(10000 + Math.random() * 89999); /* [МАТЕМАТИКА] */
    const orders = getOrders();
    orders.push({
        num,
        date: new Date().toLocaleString('ru-RU'),
        customer: {
            name: document.getElementById('customerName').value.trim(),
            phone: document.getElementById('customerPhone').value.trim(),
            email: document.getElementById('customerEmail').value.trim(),
            address: document.getElementById('customerAddress').value.trim()
        },
        items: cart,
        total: cart.reduce((s, i) => s + i.price * (i.qty || 1), 0),
        status: 'new',
        deadline: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString().slice(0, 10),
        done: false
    });
    saveOrders(orders);
    saveCart([]);
    updateCartBadge();
    window.location.href = 'track.html?num=' + num;
    return false;
}

/* ============================================================
   ОТСЛЕЖИВАНИЕ ЗАКАЗА
   ============================================================ */
const STATUS_STEPS = [
    { key: 'new', label: 'Новый' },
    { key: 'working', label: 'В работе' },
    { key: 'ready', label: 'Готов' },
    { key: 'done', label: 'Выдан' }
];

function renderTrack() {
    const box = document.getElementById('trackBox');
    if (!box) return;
    const num = (new URLSearchParams(window.location.search)).get('num') || '';
    const inp = document.getElementById('trackInput');
    if (num && inp) inp.value = num;
    if (num) showTrack(num);
}

function showTrack(numArg) {
    const num = (numArg || document.getElementById('trackInput').value).trim().toUpperCase();
    const box = document.getElementById('trackResult');
    const order = getOrders().find(o => o.num === num);
    if (!order) { box.innerHTML = '<p class="empty-note">Заказ с таким номером не найден. Проверьте номер 🤍</p>'; return; }
    const cur = STATUS_STEPS.findIndex(s => s.key === order.status);
    box.innerHTML = `
        <div class="order-card">
            <h3>Заказ ${esc(order.num)}</h3>
            <p>от ${esc(order.date)} · ${esc(order.customer.name)}</p>
            <div class="track-steps">
                ${STATUS_STEPS.map((s, i) => `
                    <div class="track-step ${i < cur ? 'done' : ''} ${i === cur ? 'current' : ''}">
                        <div class="dot">${i < cur ? '✓' : i === cur ? '☁️' : ''}</div><small>${s.label}</small>
                    </div>`).join('')}
            </div>
            <p><strong>Срок готовности:</strong> ${esc(order.deadline)}</p>
            <p><strong>Сумма:</strong> ${order.total} ₽</p>
            <div class="m-label">Состав заказа</div>
            ${order.items.map(it => `<p>• ${esc(it.name)} × ${it.qty || 1} — ${it.price * (it.qty || 1)} ₽</p>`).join('')}
            ${(order.items.some(i => i.sketch) || order.items.some(i => i.refs && i.refs.length)) ? `
                <div class="m-label">Ваши материалы</div>
                <div class="pics-row">
                    ${order.items.filter(i => i.sketch).map(i => `<img src="${i.sketch}" title="Эскиз вышивки">`).join('')}
                    ${order.items.flatMap(i => i.refs || []).map(r => `<img src="${r}" title="Референс">`).join('')}
                </div>` : ''}
            ${order.status === 'done' ? '<p style="margin-top:.6rem;font-weight:800;color:var(--sage)">Заказ выдан — спасибо, что были с нами! 🌷</p>' : ''}
        </div>`;
}

/* ============================================================
   АДМИНКА
   ============================================================ */
function isAdmin() { return sessionStorage.getItem('bag_admin') === '1'; }
function tryLogin() {
    const v = document.getElementById('adminPass').value;
    if (v === ADMIN_PASS) {
        sessionStorage.setItem('bag_admin', '1');
        renderAdminGate();
        renderAdmin();
    } else showToast('Пароль не подходит 🙈');
}
function logout() {
    sessionStorage.removeItem('bag_admin');
    window.location.href = 'index.html';
}
function renderAdminGate() {
    const gate = document.getElementById('loginGate');
    const panel = document.getElementById('adminPanel');
    const btn = document.getElementById('logoutBtn');
    if (!gate) return;
    gate.style.display = isAdmin() ? 'none' : 'block';
    panel.style.display = isAdmin() ? 'block' : 'none';
    if (btn) btn.style.display = isAdmin() ? 'inline-block' : 'none';
}
function switchTab(id) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + id));
}

/* --- Товары --- */
function renderAdminProducts() {
    const tbody = document.querySelector('#adminProducts tbody');
    if (!tbody) return;
    const products = getProducts(), types = getTypes();
    tbody.innerHTML = products.map(p => `
        <tr>
            <td>
                <div class="photo-cell">
                    ${(p.photos || []).map((ph, i) => `<div class="mini" title="Нажмите, чтобы удалить" onclick="removePhoto(${p.id},${i})"><img src="${ph}"><span class="rm">✕</span></div>`).join('')}
                    ${(p.photos || []).length < 5 ? `<button class="photo-add" title="Добавить фото" onclick="document.getElementById('photo-${p.id}').click()">+</button><input type="file" id="photo-${p.id}" accept="image/*" multiple style="display:none" onchange="addPhotos(${p.id}, this)">` : ''}
                </div>
            </td>
            <td><input type="text" value="${esc(p.name)}" onchange="updateProduct(${p.id},'name',this.value)"></td>
            <td>
                <select onchange="updateProduct(${p.id},'type',this.value)">
                    ${types.map(t => `<option value="${t.id}" ${p.type === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
                </select>
            </td>
            <td><input type="number" value="${p.price}" style="width:90px" onchange="updateProduct(${p.id},'price',+this.value)"></td>
            <td><input type="text" value="${esc(p.material)}" onchange="updateProduct(${p.id},'material',this.value)"></td>
            <td><textarea rows="2" onchange="updateProduct(${p.id},'desc',this.value)">${esc(p.desc)}</textarea></td>
            <td>
                <label class="switch"><input type="checkbox" ${p.available ? 'checked' : ''} onchange="updateProduct(${p.id},'available',this.checked)"><span class="slider"></span></label>
            </td>
            <td><button class="btn-danger" onclick="deleteProduct(${p.id})">Удалить</button></td>
        </tr>`).join('') || '<tr><td colspan="8" class="empty-note">Товаров нет — добавьте первый ниже</td></tr>';
}

function updateProduct(id, field, value) {
    const products = getProducts();
    const p = products.find(x => x.id === id);
    if (!p) return;
    p[field] = value;
    saveProducts(products);
    showToast('Сохранено ✓');
}
function deleteProduct(id) {
    saveProducts(getProducts().filter(p => p.id !== id));
    renderAdminProducts();
    showToast('Товар удалён');
}
function addPhotos(id, input) {
    (async () => {
        const products = getProducts();
        const p = products.find(x => x.id === id);
        if (!p) return;
        p.photos = p.photos || [];
        for (const f of input.files) {
            if (p.photos.length >= 5) { showToast('Максимум 5 фото на товар'); break; }
            try { p.photos.push(await compressImage(f, 600)); } catch (e) {}
        }
        saveProducts(products);
        renderAdminProducts();
        showToast('Фото добавлено 📷');
    })();
}
function removePhoto(id, idx) {
    const products = getProducts();
    const p = products.find(x => x.id === id);
    if (!p) return;
    p.photos.splice(idx, 1);
    saveProducts(products);
    renderAdminProducts();
}
function addProduct() { /* названия придумывает автор */
    const name = document.getElementById('newProdName').value.trim();
    const price = +document.getElementById('newProdPrice').value;
    const type = document.getElementById('newProdType').value;
    const material = document.getElementById('newProdMaterial').value.trim();
    const desc = document.getElementById('newProdDesc').value.trim();
    if (!name || !price) { showToast('Заполните название и цену'); return; }
    const products = getProducts();
    products.push({ id: Date.now(), name, price, type, material, desc, available: true, photos: [] });
    saveProducts(products);
    renderAdminProducts();
    document.getElementById('newProdName').value = '';
    document.getElementById('newProdPrice').value = '';
    document.getElementById('newProdMaterial').value = '';
    document.getElementById('newProdDesc').value = '';
    showToast('Товар в каталоге ✨');
}

/* --- Типы сумок --- */
function renderAdminTypes() {
    const box = document.getElementById('typesList');
    if (!box) return;
    box.innerHTML = getTypes().map(t => `
        <div style="display:flex;gap:.6rem;align-items:center;margin-bottom:.5rem">
            <input type="text" value="${esc(t.name)}" onchange="renameType('${t.id}',this.value)" style="max-width:220px">
            <button class="btn-danger btn-sm" onclick="deleteType('${t.id}')">✕</button>
        </div>`).join('');
}
function addType() {
    const inp = document.getElementById('newTypeName');
    const name = inp.value.trim();
    if (!name) return;
    const types = getTypes();
    types.push({ id: 't' + Date.now(), name });
    saveTypes(types); inp.value = ''; renderAdminTypes();
    renderTypeSelect(); showToast('Тип добавлен');
}
function renameType(id, name) {
    const types = getTypes();
    const t = types.find(x => x.id === id);
    if (t && name.trim()) t.name = name.trim();
    saveTypes(types); renderTypeSelect();
}
function deleteType(id) {
    saveTypes(getTypes().filter(t => t.id !== id));
    renderAdminTypes(); renderTypeSelect();
}
function renderTypeSelect() {
    const sel = document.getElementById('newProdType');
    if (sel) sel.innerHTML = getTypes().map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
}

/* --- Цвета тканей --- */
function renderAdminColors() {
    const box = document.getElementById('colorsList');
    if (!box) return;
    box.innerHTML = getColors().map(c => `
        <div style="display:flex;gap:.6rem;align-items:center;margin-bottom:.5rem;flex-wrap:wrap">
            <input type="color" value="${c.hex}" style="width:44px;height:34px;padding:2px;border:1px solid var(--border);border-radius:8px" onchange="updateColor('${c.id}','hex',this.value)">
            <input type="text" value="${esc(c.name)}" onchange="updateColor('${c.id}','name',this.value)" style="max-width:200px">
            <label class="switch"><input type="checkbox" ${c.available ? 'checked' : ''} onchange="updateColor('${c.id}','available',this.checked)"><span class="slider"></span></label>
            <small>${c.available ? 'в наличии' : 'скоро будет'}</small>
            <button class="btn-danger btn-sm" onclick="deleteColor('${c.id}')">✕</button>
        </div>`).join('');
}
function updateColor(id, field, value) {
    const colors = getColors();
    const c = colors.find(x => x.id === id);
    if (c) c[field] = value;
    saveColors(colors); showToast('Сохранено ✓');
}
function deleteColor(id) {
    saveColors(getColors().filter(c => c.id !== id));
    renderAdminColors();
}
function addColor() {
    const name = document.getElementById('newColorName').value.trim();
    const hex = document.getElementById('newColorHex').value;
    if (!name) { showToast('Придумайте название цвета'); return; }
    const colors = getColors();
    colors.push({ id: 'c' + Date.now(), name, hex, available: true });
    saveColors(colors);
    document.getElementById('newColorName').value = '';
    renderAdminColors(); showToast('Цвет добавлен 🎨');
}

/* --- Заказы --- */
function renderAdminOrders() {
    const box = document.getElementById('ordersList');
    if (!box) return;
    const orders = getOrders().slice().reverse();
    if (!orders.length) { box.innerHTML = '<p class="empty-note">Заказов пока нет 🕊️</p>'; return; }
    box.innerHTML = orders.map(o => `
        <div class="order-admin-card">
            <div class="head">
                <div>
                    <strong>${esc(o.num)}</strong> <span class="status-badge status-${o.status}">${(STATUS_STEPS.find(s => s.key === o.status) || {}).label || ''}</span>
                    <div><small>${esc(o.date)}</small></div>
                </div>
                <div style="text-align:right">
                    <div><strong>${o.total} ₽</strong></div>
                    <small>${esc(o.customer.name)} · ${esc(o.customer.phone)}</small><br>
                    <small>${esc(o.customer.address)}</small>
                </div>
            </div>
            <div class="cfg">
                ${o.items.map(it => {
                    const cfgLine = it.kind === 'custom'
                        ? ` — декор: ${it.config.decor === 'embroidery' ? 'вышивка' : it.config.decor === 'knitting' ? 'вязаные элементы' : 'без'}, цвет: ${esc(it.config.color)}, застёжка: ${it.config.clasp === 'fermuar' ? 'фермуар' : it.config.clasp === 'zipper' ? 'молния' : 'без'}, ремешок: ${it.config.strap === 'leather' ? 'кожаный' : it.config.strap === 'chain' ? 'цепочка' : 'без'}` : '';
                    return `<p>• <strong>${esc(it.name)}</strong> × ${it.qty || 1} — ${it.price * (it.qty || 1)} ₽${cfgLine}</p>`;
                }).join('')}
            </div>
            ${(o.items.some(i => i.sketch) || o.items.some(i => i.refs && i.refs.length) || o.items.some(i => i.thumb)) ? `
                <div class="pics-row">
                    ${o.items.filter(i => i.thumb).map(i => `<img src="${i.thumb}" title="Фото товара">`).join('')}
                    ${o.items.filter(i => i.sketch).map(i => `<img src="${i.sketch}" title="Эскиз вышивки" style="outline:3px solid var(--mustard)">`).join('')}
                    ${o.items.flatMap(i => i.refs || []).map(r => `<img src="${r}" title="Референс" style="outline:3px dashed var(--sage)">`).join('')}
                </div>
                <small>жёлтая рамка — эскиз, пунктирная — референсы</small>` : ''}
            <div style="display:flex;gap:1rem;align-items:center;margin-top:.8rem;flex-wrap:wrap">
                <label>Срок: <input type="date" value="${esc(o.deadline)}" onchange="setDeadline('${o.num}',this.value)" style="width:auto"></label>
                <label class="switch" title="Отметить как выполненный"><input type="checkbox" ${o.done ? 'checked' : ''} onchange="markDone('${o.num}',this.checked)"><span class="slider"></span></label>
                <small>выполнен</small>
                <button class="btn-danger btn-sm" style="margin-left:auto" onclick="deleteOrder('${o.num}')">Удалить заказ</button>
            </div>
        </div>`).join('');
}
function setOrderStatus(num, status) {
    const orders = getOrders();
    const o = orders.find(x => x.num === num);
    if (o) { o.status = status; if (status === 'done') o.done = true; saveOrders(orders); renderAdminOrders(); }
}
function setDeadline(num, d) {
    const orders = getOrders();
    const o = orders.find(x => x.num === num);
    if (o) { o.deadline = d; saveOrders(orders); showToast('Срок обновлён 📅'); }
}
function markDone(num, v) {
    const orders = getOrders();
    const o = orders.find(x => x.num === num);
    if (o) { o.done = v; if (v) o.status = 'done'; saveOrders(orders); renderAdminOrders(); }
}
function deleteOrder(num) {
    saveOrders(getOrders().filter(o => o.num !== num));
    renderAdminOrders();
}

/* --- Оформление: фон сайта --- */
function renderAdminBg() {
    const box = document.getElementById('bgPreviewWrap');
    if (!box) return;
    const bg = lsGet('bag_bg', null);
    box.innerHTML = bg ? `<img src="${bg}" class="bg-preview" alt="фон">` : '<p class="empty-note">Фон не задан — используется кремовый цвет сайта</p>';
    document.getElementById('resetBgBtn').style.display = bg ? 'inline-block' : 'none';
}
function uploadBg(input) {
    const f = input.files[0];
    if (!f) return;
    compressImage(f, 1600).then(url => {
        lsSet('bag_bg', url);
        applyBg(); renderAdminBg();
        showToast('Фон обновлён ☁️');
    }).catch(() => showToast('Не удалось загрузить картинку'));
}
function resetBg() {
    localStorage.removeItem('bag_bg');
    applyBg(); renderAdminBg();
}

/* --- Главная админ-функция --- */
function renderAdmin() {
    if (!isAdmin()) return;
    renderAdminProducts(); renderTypeSelect(); renderAdminTypes(); renderAdminColors(); renderAdminOrders(); renderAdminBg();
}
