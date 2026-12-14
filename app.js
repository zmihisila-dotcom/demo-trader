const tg = window.Telegram?.WebApp;
if (tg) { tg.ready(); tg.expand(); try { tg.setHeaderColor("#10141d"); tg.setBackgroundColor("#10141d"); } catch(e) {} }

const assets = [
  {s:"btcusdt", symbol:"BTC", name:"Bitcoin", icon:"₿"},
  {s:"ethusdt", symbol:"ETH", name:"Ethereum", icon:"Ξ"},
  {s:"tonusdt", symbol:"TON", name:"Toncoin", icon:"T"},
  {s:"solusdt", symbol:"SOL", name:"Solana", icon:"◎"},
  {s:"bnbusdt", symbol:"BNB", name:"BNB", icon:"◆"}
];
const KEY="demoTrader_v1";
const initial={cash:10000, holdings:{}, history:[]};
let state=loadState(), prices={}, changes={}, selected="BTC";
const $=id=>document.getElementById(id);
function loadState(){try{return {...initial,...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return structuredClone(initial)}}
function save(){localStorage.setItem(KEY,JSON.stringify(state));render()}
function money(n){return "$"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
function price(n){return n?money(n):"—"}
function totalHoldings(){return Object.entries(state.holdings).reduce((a,[s,q])=>a+q*(prices[s]||0),0)}
function equity(){return state.cash+totalHoldings()}
function render(){
  $("equity").textContent=money(equity());$("cash").textContent=money(state.cash);
  const pnl=equity()-10000, pct=pnl/10000*100;
  $("pnl").textContent=(pnl>=0?"+":"")+money(pnl)+" ("+(pct>=0?"+":"")+pct.toFixed(2)+"%)";
  $("pnl").className=pnl>=0?"positive":"negative";
  $("coins").innerHTML=assets.map(a=>{
    const p=prices[a.symbol], c=changes[a.symbol]||0;
    return `<button class="coin ${selected===a.symbol?"selected":""}" data-symbol="${a.symbol}">
      <div class="coin-left"><div class="coin-icon">${a.icon}</div><div><div class="coin-name">${a.name}</div><div class="coin-pair">${a.symbol}/USDT</div></div></div>
      <div class="coin-right">${price(p)}<div class="change ${c>=0?"positive":"negative"}">${c>=0?"+":""}${c.toFixed(2)}%</div></div></button>`;
  }).join("");
  document.querySelectorAll(".coin").forEach(b=>b.onclick=()=>{selected=b.dataset.symbol;updateSelected();render()});
  updateSelected();renderHoldings();renderHistory();
}
function updateSelected(){$("selectedSymbol").textContent=selected+"/USDT";$("selectedPrice").textContent=price(prices[selected]);}
function renderHoldings(){
 const rows=Object.entries(state.holdings).filter(([,q])=>q>0);
 $("holdings").innerHTML=rows.length?rows.map(([s,q])=>`<div class="list-row"><div><div class="list-title">${s}/USDT</div><div class="list-sub">${q.toFixed(8)} ${s}</div></div><div class="right"><div class="list-title">${money(q*(prices[s]||0))}</div><div class="list-sub">Текущая стоимость</div></div></div>`).join(""):'<div class="empty">Пока нет активов. Перейди в «Рынок», чтобы совершить первую сделку.</div>';
}
function renderHistory(){
 $("historyList").innerHTML=state.history.length?state.history.slice(0,30).map(t=>`<div class="list-row"><div><div class="list-title ${t.side==="BUY"?"positive":"negative"}">${t.side==="BUY"?"Покупка":"Продажа"} ${t.symbol}</div><div class="list-sub">${new Date(t.time).toLocaleString("ru-RU")}</div></div><div class="right"><div class="list-title">${money(t.total)}</div><div class="list-sub">${t.qty.toFixed(6)} × ${money(t.price)}</div></div></div>`).join(""):'<div class="empty">История сделок пока пуста.</div>';
}
let toastTimer;
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function trade(side){
 const p=prices[selected], amount=Number($("amount").value);
 if(!p){toast("Ожидаем актуальную котировку");return}
 if(!Number.isFinite(amount)||amount<=0){toast("Введи корректную сумму");return}
 const fee=0.001;
 if(side==="BUY"){
   const spend=amount;
   if(spend>state.cash){toast("Недостаточно виртуальных средств");return}
   const qty=(spend*(1-fee))/p;state.cash-=spend;state.holdings[selected]=(state.holdings[selected]||0)+qty;
   state.history.unshift({side,symbol:selected,qty,price:p,total:spend,time:Date.now()});
 }else{
   const qty=amount/p, owned=state.holdings[selected]||0;
   if(qty>owned){toast("Недостаточно монет для продажи");return}
   const receive=amount*(1-fee);state.holdings[selected]=owned-qty;state.cash+=receive;
   state.history.unshift({side,symbol:selected,qty,price:p,total:amount,time:Date.now()});
 }
 save();toast(side==="BUY"?"Покупка выполнена":"Продажа выполнена");
}
$("buy").onclick=()=>trade("BUY");$("sell").onclick=()=>trade("SELL");
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{
 document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
 document.querySelectorAll(".panel").forEach(x=>x.classList.toggle("hidden",x.id!==b.dataset.tab));
});
function connect(){
 const streams=assets.map(a=>a.s+"@ticker").join("/");
 const ws=new WebSocket("wss://stream.binance.com:9443/stream?streams="+streams);
 ws.onopen=()=>{$("connection").textContent="Котировки подключены";$("connection").className="positive small"};
 ws.onmessage=e=>{
  const d=JSON.parse(e.data).data, a=assets.find(x=>x.s===d.s);if(!a)return;
  prices[a.symbol]=Number(d.c);changes[a.symbol]=Number(d.P);render();
 };
 ws.onerror=()=>{$("connection").textContent="Ошибка соединения";$("connection").className="negative small"};
 ws.onclose=()=>{$("connection").textContent="Переподключение…";setTimeout(connect,2500)};
}
render();connect();
