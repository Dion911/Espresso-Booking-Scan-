/* Espresso Booking PWA — vanilla JS, hash routing, localStorage orders */
const $ = (q, el=document) => el.querySelector(q);
const $$ = (q, el=document) => [...el.querySelectorAll(q)];

const state = {
  cart: [],
  customer: {
    name: "",
    mobile: "",
    pickup: "",
    payment: "Cash",
    notes: ""
  },
  settings: loadJSON("lk_settings", { webhookUrl: "" })
};

const MENU = [
  { id:"espresso", name:"Espresso", desc:"1 shot, strong & clean.", price: 95 },
  { id:"americano", name:"Americano", desc:"Espresso + water.", price: 110 },
  { id:"latte", name:"Latte", desc:"Espresso + milk.", price: 140 },
  { id:"cap", name:"Cappuccino", desc:"Foamy + balanced.", price: 140 },
  { id:"mocha", name:"Mocha", desc:"Chocolatey comfort.", price: 155 },
  { id:"icedlatte", name:"Iced Latte", desc:"Cold + creamy.", price: 150 },
];

const SIZES = [
  { id:"regular", name:"Regular", price: 0 },
  { id:"large", name:"Large", price: 20 },
];

const MILK = [
  { id:"default", name:"Default milk", price: 0 },
  { id:"oat", name:"Oat milk", price: 25 },
  { id:"soy", name:"Soy milk", price: 20 },
];

const ADDONS = [
  { id:"xshot", name:"Extra shot", price: 35 },
  { id:"vanilla", name:"Vanilla syrup", price: 20 },
  { id:"caramel", name:"Caramel syrup", price: 20 },
  { id:"decaf", name:"Decaf (if available)", price: 15 },
];

function peso(n){ return "₱" + Number(n).toFixed(0); }

function uid(){
  const s = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i=0;i<6;i++) out += s[Math.floor(Math.random()*s.length)];
  return out;
}

function loadJSON(key, fallback){
  try{
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  }catch(e){ return fallback; }
}
function saveJSON(key, value){
  localStorage.setItem(key, JSON.stringify(value));
}

function getOrders(){
  return loadJSON("lk_orders", []);
}
function setOrders(arr){
  saveJSON("lk_orders", arr);
}

function cartTotal(){
  return state.cart.reduce((sum, it) => sum + it.lineTotal, 0);
}

function ensurePickupDefault(){
  if (state.customer.pickup) return;
  const d = new Date(Date.now()+20*60*1000);
  const pad = n => String(n).padStart(2,"0");
  state.customer.pickup = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function route(){
  const outlet = $("#routeOutlet");
  const hash = (location.hash || "#/").replace("#", "");
  const path = hash.split("?")[0];
  const params = new URLSearchParams(hash.split("?")[1] || "");

  if (path === "/"){
    outlet.innerHTML = renderHomeInline();
    bindHomeInline();
    return;
  }
  if (path === "/menu"){
    outlet.innerHTML = renderMenu();
    bindMenu();
    return;
  }
  if (path === "/customize"){
    const id = params.get("id");
    outlet.innerHTML = renderCustomize(id);
    bindCustomize(id);
    return;
  }
  if (path === "/checkout"){
    outlet.innerHTML = renderCheckout();
    bindCheckout();
    return;
  }
  if (path === "/success"){
    const orderId = params.get("id") || "";
    outlet.innerHTML = renderSuccess(orderId);
    bindSuccess(orderId);
    return;
  }
  if (path === "/orders"){
    outlet.innerHTML = renderOrders();
    bindOrders();
    return;
  }
  if (path === "/admin"){
    outlet.innerHTML = renderAdmin();
    bindAdmin();
    return;
  }

  outlet.innerHTML = `<div class="muted">Not found. <a class="kbd" href="#/">Go home</a></div>`;
}

function renderHomeInline(){
  return `
    <div class="grid two">
      <div class="item">
        <div class="itemTop">
          <div>
            <div class="itemTitle">Fast order flow</div>
            <div class="muted mini">Menu → Customize → Checkout → Send</div>
          </div>
          <span class="badge">PWA</span>
        </div>
        <hr class="sep">
        <div class="row">
          <a class="btn primary" href="#/menu">Order now</a>
          <a class="btn" href="#/admin">Admin</a>
        </div>
      </div>
      <div class="item">
        <div class="itemTitle">Optional: auto-send</div>
        <div class="muted mini">Set a webhook (Google Apps Script) so orders post to your Google Sheet.</div>
        <hr class="sep">
        <div class="mini muted">Go to <span class="kbd">#/admin</span> → paste Webhook URL.</div>
      </div>
    </div>
  `;
}
function bindHomeInline(){}

function renderMenu(){
  const items = MENU.map(m => `
    <div class="item">
      <div class="itemTop">
        <div>
          <div class="itemTitle">${escapeHTML(m.name)}</div>
          <div class="muted mini">${escapeHTML(m.desc)}</div>
        </div>
        <div class="price">${peso(m.price)}</div>
      </div>
      <hr class="sep">
      <div class="row">
        <a class="btn primary" href="#/customize?id=${encodeURIComponent(m.id)}">Customize</a>
        <button class="btn" data-quickadd="${m.id}">Quick add</button>
      </div>
    </div>
  `).join("");

  return `
    <div>
      <div class="row" style="justify-content:space-between; align-items:center">
        <div>
          <div class="itemTitle">Menu</div>
          <div class="muted mini">Tap customize for details (size, milk, add-ons).</div>
        </div>
        <a class="btn small" href="#/checkout">Cart <span class="kbd" id="cartCount">0</span></a>
      </div>
      <hr class="sep">
      <div class="list">${items}</div>
    </div>
  `;
}

function bindMenu(){
  updateCartCount();
  $$("[data-quickadd]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-quickadd");
      const menu = MENU.find(x => x.id === id);
      addToCart({
        menuId: menu.id,
        name: menu.name,
        basePrice: menu.price,
        size: SIZES[0],
        milk: MILK[0],
        addons: [],
        qty: 1
      });
      toast("Added to cart");
      updateCartCount();
    });
  });
}

function renderCustomize(id){
  const m = MENU.find(x => x.id === id) || MENU[0];
  const sizeChips = SIZES.map(s => `<button class="chip" data-size="${s.id}" aria-pressed="${s.id==="regular"}">${escapeHTML(s.name)} ${s.price?`(+${peso(s.price)})`:""}</button>`).join("");
  const milkChips = MILK.map(s => `<button class="chip" data-milk="${s.id}" aria-pressed="${s.id==="default"}">${escapeHTML(s.name)} ${s.price?`(+${peso(s.price)})`:""}</button>`).join("");
  const addonChips = ADDONS.map(a => `<button class="chip" data-addon="${a.id}" aria-pressed="false">${escapeHTML(a.name)} ${a.price?`(+${peso(a.price)})`:""}</button>`).join("");

  return `
    <div>
      <div class="row" style="justify-content:space-between; align-items:flex-start">
        <div>
          <div class="itemTitle">${escapeHTML(m.name)}</div>
          <div class="muted mini">${escapeHTML(m.desc)}</div>
        </div>
        <div class="price">${peso(m.price)}</div>
      </div>

      <hr class="sep">

      <div class="field">
        <label>Size</label>
        <div class="chips" id="sizeChips">${sizeChips}</div>
      </div>

      <div class="field">
        <label>Milk</label>
        <div class="chips" id="milkChips">${milkChips}</div>
      </div>

      <div class="field">
        <label>Add-ons</label>
        <div class="chips" id="addonChips">${addonChips}</div>
      </div>

      <div class="grid two">
        <div class="field">
          <label>Quantity</label>
          <input type="number" id="qty" inputmode="numeric" min="1" value="1">
        </div>
        <div class="field">
          <label>Special request (optional)</label>
          <input type="text" id="lineNote" placeholder="e.g., less sweet, extra hot">
        </div>
      </div>

      <hr class="sep">

      <div class="row">
        <button class="btn primary" id="addBtn">Add to cart</button>
        <a class="btn" href="#/menu">Back</a>
        <a class="btn" href="#/checkout">Go to checkout</a>
      </div>

      <div class="mini muted" id="livePrice"></div>
    </div>
  `;
}

function bindCustomize(id){
  const m = MENU.find(x => x.id === id) || MENU[0];
  let chosenSize = SIZES[0];
  let chosenMilk = MILK[0];
  let chosenAddons = new Set();

  const sizeWrap = $("#sizeChips");
  const milkWrap = $("#milkChips");
  const addonWrap = $("#addonChips");
  const qtyEl = $("#qty");
  const noteEl = $("#lineNote");
  const live = $("#livePrice");

  function recalc(){
    const qty = Math.max(1, parseInt(qtyEl.value || "1", 10));
    const addons = [...chosenAddons].map(id => ADDONS.find(a => a.id === id)).filter(Boolean);
    const unit = m.price + chosenSize.price + chosenMilk.price + addons.reduce((s,a)=>s+a.price,0);
    live.textContent = `Estimated: ${peso(unit)} each • ${peso(unit*qty)} total`;
  }

  function setPressed(list, attr, chosenId){
    list.querySelectorAll(".chip").forEach(ch => {
      const id = ch.getAttribute(attr);
      ch.setAttribute("aria-pressed", id === chosenId ? "true" : "false");
    });
  }

  sizeWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-size]");
    if(!btn) return;
    chosenSize = SIZES.find(s => s.id === btn.getAttribute("data-size")) || SIZES[0];
    setPressed(sizeWrap, "data-size", chosenSize.id);
    recalc();
  });

  milkWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-milk]");
    if(!btn) return;
    chosenMilk = MILK.find(s => s.id === btn.getAttribute("data-milk")) || MILK[0];
    setPressed(milkWrap, "data-milk", chosenMilk.id);
    recalc();
  });

  addonWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-addon]");
    if(!btn) return;
    const aid = btn.getAttribute("data-addon");
    const now = !(btn.getAttribute("aria-pressed") === "true");
    btn.setAttribute("aria-pressed", now ? "true" : "false");
    if(now) chosenAddons.add(aid); else chosenAddons.delete(aid);
    recalc();
  });

  qtyEl.addEventListener("input", recalc);
  recalc();

  $("#addBtn").addEventListener("click", () => {
    const qty = Math.max(1, parseInt(qtyEl.value || "1", 10));
    const addons = [...chosenAddons].map(id => ADDONS.find(a => a.id === id)).filter(Boolean);
    addToCart({
      menuId: m.id,
      name: m.name,
      basePrice: m.price,
      size: chosenSize,
      milk: chosenMilk,
      addons,
      qty,
      lineNote: (noteEl.value || "").trim()
    });
    toast("Added to cart");
    location.hash = "#/checkout";
  });
}

function addToCart(line){
  const unit = line.basePrice + (line.size?.price||0) + (line.milk?.price||0) + (line.addons||[]).reduce((s,a)=>s+(a.price||0),0);
  const lineTotal = unit * (line.qty||1);
  state.cart.push({
    id: uid(),
    ...line,
    unitPrice: unit,
    lineTotal
  });
}

function renderCheckout(){
  ensurePickupDefault();
  const cart = state.cart;
  const cartHtml = cart.length ? cart.map(it => `
    <div class="item">
      <div class="itemTop">
        <div>
          <div class="itemTitle">${escapeHTML(it.name)} <span class="badge">${escapeHTML(it.size.name)}</span></div>
          <div class="muted mini">${escapeHTML(it.milk.name)}${it.addons?.length?` • +${it.addons.map(a=>escapeHTML(a.name)).join(", ")}`:""}</div>
          ${it.lineNote?`<div class="muted mini">Note: ${escapeHTML(it.lineNote)}</div>`:""}
        </div>
        <div style="text-align:right">
          <div class="price">${peso(it.lineTotal)}</div>
          <div class="muted mini">${it.qty} × ${peso(it.unitPrice)}</div>
        </div>
      </div>
      <hr class="sep">
      <div class="row">
        <button class="btn small danger" data-remove="${it.id}">Remove</button>
      </div>
    </div>
  `).join("") : `<div class="muted">Your cart is empty. <a class="kbd" href="#/menu">Pick a drink</a></div>`;

  return `
    <div>
      <div class="row" style="justify-content:space-between; align-items:center">
        <div>
          <div class="itemTitle">Checkout</div>
          <div class="muted mini">Confirm details, then submit.</div>
        </div>
        <div class="total"><span>Total</span> <span>${peso(cartTotal())}</span></div>
      </div>

      <hr class="sep">

      <div class="list">${cartHtml}</div>

      <hr class="sep">

      <div class="grid two">
        <div>
          <div class="field">
            <label>Name</label>
            <input id="cName" autocomplete="name" placeholder="e.g., Dion" value="${escapeAttr(state.customer.name)}">
          </div>
          <div class="field">
            <label>Mobile (for pickup contact)</label>
            <input id="cMobile" autocomplete="tel" inputmode="tel" placeholder="09xx..." value="${escapeAttr(state.customer.mobile)}">
          </div>
        </div>
        <div>
          <div class="field">
            <label>Pickup time</label>
            <input id="cPickup" type="time" value="${escapeAttr(state.customer.pickup)}">
          </div>
          <div class="field">
            <label>Payment</label>
            <select id="cPay">
              ${["Cash","GCash","Card"].map(p => `<option ${p===state.customer.payment?"selected":""}>${p}</option>`).join("")}
            </select>
          </div>
        </div>
      </div>

      <div class="field">
        <label>Notes (optional)</label>
        <textarea id="cNotes" placeholder="Allergies, sweetness, etc.">${escapeHTML(state.customer.notes||"")}</textarea>
      </div>

      <div class="row">
        <button class="btn primary" id="submitBtn" ${state.cart.length? "":"disabled"}>Submit order</button>
        <a class="btn" href="#/menu">Add more</a>
        <button class="btn ghost" id="clearBtn" ${state.cart.length? "":"disabled"}>Clear cart</button>
      </div>

      <div class="mini muted" style="margin-top:10px">
        If you set a webhook in <span class="kbd">#/admin</span>, submitting will send the order to your Google Sheet automatically.
      </div>
    </div>
  `;
}

function bindCheckout(){
  updateCartCount();
  $$("[data-remove]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-remove");
      state.cart = state.cart.filter(x => x.id !== id);
      route();
      toast("Removed");
    });
  });

  $("#cName").addEventListener("input", (e)=> state.customer.name = e.target.value);
  $("#cMobile").addEventListener("input", (e)=> state.customer.mobile = e.target.value);
  $("#cPickup").addEventListener("input", (e)=> state.customer.pickup = e.target.value);
  $("#cPay").addEventListener("change", (e)=> state.customer.payment = e.target.value);
  $("#cNotes").addEventListener("input", (e)=> state.customer.notes = e.target.value);

  $("#clearBtn")?.addEventListener("click", () => {
    state.cart = [];
    toast("Cleared");
    route();
  });

  $("#submitBtn")?.addEventListener("click", async () => {
    const name = (state.customer.name||"").trim();
    if (!name) { toast("Please add your name"); return; }
    if (state.cart.length === 0) { toast("Cart is empty"); return; }

    const order = buildOrderPayload();
    const orders = getOrders();
    orders.unshift(order);
    setOrders(orders);
    state.cart = [];

    // try webhook
    let sent = false;
    if (state.settings.webhookUrl){
      try{
        const res = await fetch(state.settings.webhookUrl, {
          method: "POST",
          headers: { "Content-Type":"application/json" },
          body: JSON.stringify(order)
        });
        sent = res.ok;
      }catch(err){
        sent = false;
      }
    }
    toast(sent ? "Order sent!" : "Order saved — tap Send on next screen");
    location.hash = `#/success?id=${encodeURIComponent(order.orderId)}`;
  });
}

function buildOrderPayload(){
  const now = new Date();
  const orderId = "LK-" + uid();
  const items = state.cart.map(it => ({
    name: it.name,
    size: it.size?.name,
    milk: it.milk?.name,
    addons: (it.addons||[]).map(a=>a.name),
    qty: it.qty,
    unitPrice: it.unitPrice,
    lineTotal: it.lineTotal,
    note: it.lineNote || ""
  }));
  const total = items.reduce((s,i)=>s+i.lineTotal,0);

  return {
    orderId,
    createdAt: now.toISOString(),
    shop: "Lota Kopi",
    channel: "PWA",
    customer: {
      name: (state.customer.name||"").trim(),
      mobile: (state.customer.mobile||"").trim(),
      pickup: (state.customer.pickup||"").trim(),
      payment: state.customer.payment,
      notes: (state.customer.notes||"").trim()
    },
    items,
    total
  };
}

function renderSuccess(orderId){
  const order = getOrders().find(o => o.orderId === orderId);
  if(!order){
    return `<div class="muted">Order not found. <a class="kbd" href="#/orders">View orders</a></div>`;
  }
  const msg = buildOrderMessage(order);
  const enc = encodeURIComponent(msg);

  return `
    <div>
      <div class="itemTop">
        <div>
          <div class="itemTitle">Order confirmed</div>
          <div class="muted mini">Order ID: <span class="kbd">${escapeHTML(order.orderId)}</span></div>
        </div>
        <span class="badge">Total ${peso(order.total)}</span>
      </div>

      <hr class="sep">

      <div class="field">
        <label>Send this to Lota Kopi</label>
        <textarea id="orderMsg" readonly>${escapeHTML(msg)}</textarea>
      </div>

      <div class="row">
        <button class="btn primary" id="copyBtn">Copy</button>
        <a class="btn" href="https://wa.me/?text=${enc}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn" href="sms:?&body=${enc}">SMS</a>
        <a class="btn" href="mailto:?subject=${encodeURIComponent("Lota Kopi Order " + order.orderId)}&body=${enc}">Email</a>
      </div>

      <hr class="sep">

      <div class="row">
        <a class="btn" href="#/menu">New order</a>
        <a class="btn" href="#/orders">My orders</a>
        <a class="btn ghost" href="#/admin">Admin</a>
      </div>

      <div class="mini muted" style="margin-top:10px">
        If a webhook is configured, your order was also attempted to be sent automatically.
      </div>
    </div>
  `;
}

function bindSuccess(orderId){
  $("#copyBtn")?.addEventListener("click", async () => {
    const txt = $("#orderMsg").value;
    try{
      await navigator.clipboard.writeText(txt);
      toast("Copied");
    }catch(e){
      toast("Copy failed — select & copy manually");
    }
  });
}

function buildOrderMessage(order){
  const lines = [];
  lines.push(`☕ Lota Kopi — Order`);
  lines.push(`Order ID: ${order.orderId}`);
  lines.push(`Name: ${order.customer.name}`);
  if (order.customer.mobile) lines.push(`Mobile: ${order.customer.mobile}`);
  if (order.customer.pickup) lines.push(`Pickup: ${order.customer.pickup}`);
  lines.push(`Payment: ${order.customer.payment}`);
  lines.push(`—`);
  order.items.forEach(it => {
    const addons = it.addons?.length ? ` +${it.addons.join(", ")}` : "";
    const note = it.note ? ` (Note: ${it.note})` : "";
    lines.push(`${it.qty}× ${it.name} • ${it.size} • ${it.milk}${addons} — ₱${Math.round(it.lineTotal)}${note}`);
  });
  lines.push(`—`);
  lines.push(`TOTAL: ₱${Math.round(order.total)}`);
  if (order.customer.notes) lines.push(`Customer notes: ${order.customer.notes}`);
  return lines.join("\n");
}

function renderOrders(){
  const orders = getOrders();
  if(!orders.length){
    return `<div class="muted">No saved orders yet. <a class="kbd" href="#/menu">Start an order</a></div>`;
  }
  const rows = orders.map(o => `
    <div class="item">
      <div class="itemTop">
        <div>
          <div class="itemTitle">${escapeHTML(o.orderId)}</div>
          <div class="muted mini">${formatLocal(o.createdAt)} • ${escapeHTML(o.customer.name||"")}</div>
        </div>
        <div style="text-align:right">
          <div class="price">${peso(o.total)}</div>
          <div class="muted mini">${(o.items||[]).length} item(s)</div>
        </div>
      </div>
      <hr class="sep">
      <div class="row">
        <a class="btn small primary" href="#/success?id=${encodeURIComponent(o.orderId)}">Open</a>
        <button class="btn small danger" data-del="${escapeAttr(o.orderId)}">Delete</button>
      </div>
    </div>
  `).join("");

  return `
    <div>
      <div class="row" style="justify-content:space-between; align-items:center">
        <div>
          <div class="itemTitle">My orders</div>
          <div class="muted mini">Stored on this device (local storage).</div>
        </div>
        <a class="btn small" href="#/menu">New</a>
      </div>
      <hr class="sep">
      <div class="list">${rows}</div>
      <hr class="sep">
      <div class="row">
        <button class="btn ghost" id="exportBtn">Export CSV</button>
        <button class="btn ghost" id="wipeBtn">Wipe all</button>
      </div>
    </div>
  `;
}

function bindOrders(){
  $$("[data-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del");
      const next = getOrders().filter(o => o.orderId !== id);
      setOrders(next);
      toast("Deleted");
      route();
    });
  });

  $("#wipeBtn")?.addEventListener("click", () => {
    if (!confirm("Delete all saved orders on this device?")) return;
    setOrders([]);
    toast("Wiped");
    route();
  });

  $("#exportBtn")?.addEventListener("click", () => {
    const orders = getOrders();
    const csv = ordersToCSV(orders);
    downloadText(csv, "lota-kopi-orders.csv", "text/csv");
  });
}

function renderAdmin(){
  const orders = getOrders();
  const webhook = state.settings.webhookUrl || "";
  return `
    <div>
      <div class="itemTop">
        <div>
          <div class="itemTitle">Admin</div>
          <div class="muted mini">Configure webhook + view local logs.</div>
        </div>
        <span class="badge">${orders.length} stored</span>
      </div>

      <hr class="sep">

      <div class="field">
        <label>Webhook URL (optional)</label>
        <input id="webhook" placeholder="https://script.google.com/macros/s/....../exec" value="${escapeAttr(webhook)}">
        <div class="mini muted">If set, Submit Order will POST JSON to this URL.</div>
      </div>

      <div class="row">
        <button class="btn primary" id="saveSettings">Save</button>
        <button class="btn" id="testWebhook">Test</button>
        <a class="btn" href="#/">Home</a>
      </div>

      <hr class="sep">

      <div class="mini muted">
        Tip: To restrict access, don’t publish this route publicly, or add a PIN (easy to add later).
      </div>
    </div>
  `;
}

function bindAdmin(){
  $("#saveSettings")?.addEventListener("click", () => {
    state.settings.webhookUrl = ($("#webhook").value || "").trim();
    saveJSON("lk_settings", state.settings);
    toast("Saved");
  });

  $("#testWebhook")?.addEventListener("click", async () => {
    const url = ($("#webhook").value || "").trim();
    if(!url){ toast("Add a webhook URL first"); return; }
    const ping = { type:"PING", at: new Date().toISOString(), shop:"Lota Kopi" };
    try{
      const res = await fetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(ping) });
      toast(res.ok ? "Webhook OK" : "Webhook error");
    }catch(e){
      toast("Webhook unreachable");
    }
  });
}

function updateCartCount(){
  const el = $("#cartCount");
  if(el) el.textContent = String(state.cart.length);
}

function formatLocal(iso){
  try{
    const d = new Date(iso);
    return d.toLocaleString(undefined, { year:"numeric", month:"short", day:"2-digit", hour:"2-digit", minute:"2-digit" });
  }catch(e){ return iso; }
}

function escapeHTML(s){
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
function escapeAttr(s){ return escapeHTML(s).replace(/\n/g, " "); }

function toast(text){
  let t = $("#toast");
  if(!t){
    t = document.createElement("div");
    t.id = "toast";
    t.className = "toast";
    document.body.appendChild(t);
  }
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toast._tm);
  toast._tm = setTimeout(()=> t.classList.remove("show"), 1800);
}

function ordersToCSV(orders){
  const header = ["orderId","createdAt","name","mobile","pickup","payment","total","items"];
  const lines = [header.join(",")];
  orders.forEach(o => {
    const items = (o.items||[]).map(it => `${it.qty}x ${it.name} (${it.size}, ${it.milk}${it.addons?.length?"; "+it.addons.join("+"):""})`).join(" | ");
    const row = [
      o.orderId,
      o.createdAt,
      (o.customer?.name||""),
      (o.customer?.mobile||""),
      (o.customer?.pickup||""),
      (o.customer?.payment||""),
      o.total,
      items
    ].map(csvCell).join(",");
    lines.push(row);
  });
  return lines.join("\n");
}
function csvCell(v){
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g,'""')}"`;
  return s;
}
function downloadText(text, filename, mime="text/plain"){
  const blob = new Blob([text], { type:mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 200);
}

// HELP dialog
$("#btnHelp")?.addEventListener("click", ()=> $("#helpDialog").showModal());
$("#closeHelp")?.addEventListener("click", ()=> $("#helpDialog").close());
$("#year").textContent = String(new Date().getFullYear());

// Router
window.addEventListener("hashchange", route);
route();

// PWA
if ("serviceWorker" in navigator){
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  });
}
