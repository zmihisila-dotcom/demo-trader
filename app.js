const tg=window.Telegram?.WebApp;
if(tg){tg.ready();tg.expand();try{tg.setHeaderColor("#10141d");tg.setBackgroundColor("#10141d")}catch(e){}}

const assets=[
 {s:"btcusdt",symbol:"BTC",name:"Bitcoin",icon:"₿"},
 {s:"ethusdt",symbol:"ETH",name:"Ethereum",icon:"Ξ"},
 {s:"tonusdt",symbol:"TON",name:"Toncoin",icon:"T"},
 {s:"solusdt",symbol:"SOL",name:"Solana",icon:"◎"},
 {s:"bnbusdt",symbol:"BNB",name:"BNB",icon:"◆"}
];
const intervals=["1m","5m","15m","1h","4h","1d"];
const KEY="demoTrader_v1", initial={cash:10000,holdings:{},history:[]};
let state=loadState(),prices={},changes={},selected="BTC",interval="1m",candles=[],socket=null,retryTimer=null,chartBusy=false;
const $=id=>document.getElementById(id);
function loadState(){try{return {...initial,...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return {...initial}}}
function save(){localStorage.setItem(KEY,JSON.stringify(state));render()}
function money(n){return "$"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})}
function price(n){return Number.isFinite(n)&&n>0?money(n):"—"}
function equity(){return state.cash+Object.entries(state.holdings).reduce((a,[s,q])=>a+q*(prices[s]||0),0)}
function render(){
 $("equity").textContent=money(equity());$("cash").textContent=money(state.cash);
 const pnl=equity()-10000,pct=pnl/10000*100;$("pnl").textContent=(pnl>=0?"+":"")+money(pnl)+" ("+(pct>=0?"+":"")+pct.toFixed(2)+"%)";$("pnl").className=pnl>=0?"positive":"negative";
 $("coins").innerHTML=assets.map(a=>{let c=changes[a.symbol]||0;return `<button class="coin ${selected===a.symbol?"selected":""}" data-symbol="${a.symbol}"><div class="coin-left"><div class="coin-icon">${a.icon}</div><div><div class="coin-name">${a.name}</div><div class="coin-pair">${a.symbol}/USDT</div></div></div><div class="coin-right">${price(prices[a.symbol])}<div class="change ${c>=0?"positive":"negative"}">${c>=0?"+":""}${c.toFixed(2)}%</div></div></button>`}).join("");
 document.querySelectorAll(".coin").forEach(b=>b.onclick=()=>selectAsset(b.dataset.symbol));
 updatePriceLabels();renderHoldings();renderHistory();
}
function updatePriceLabels(){
 $("selectedSymbol").textContent=selected+"/USDT";$("selectedPrice").textContent=price(prices[selected]);
 const a=assets.find(x=>x.symbol===selected);$("chartName").textContent=(a?.name||selected).toUpperCase()+" / USDT";
 $("chartPrice").textContent=price(prices[selected]);let c=changes[selected]||0;
 $("chartChange").textContent=(c>=0?"+":"")+c.toFixed(2)+"% за 24ч";$("chartChange").className="chart-change "+(c>=0?"positive":"negative");
}
function renderHoldings(){let rows=Object.entries(state.holdings).filter(([,q])=>q>0);$("holdings").innerHTML=rows.length?rows.map(([s,q])=>`<div class="list-row"><div><div class="list-title">${s}/USDT</div><div class="list-sub">${q.toFixed(8)} ${s}</div></div><div class="right"><div class="list-title">${money(q*(prices[s]||0))}</div><div class="list-sub">Текущая стоимость</div></div></div>`).join(""):'<div class="empty">Пока нет активов. Перейди в «Рынок», чтобы совершить первую демо-сделку.</div>'}
function renderHistory(){$("historyList").innerHTML=state.history.length?state.history.slice(0,30).map(t=>`<div class="list-row"><div><div class="list-title ${t.side==="BUY"?"positive":"negative"}">${t.side==="BUY"?"Покупка":"Продажа"} ${t.symbol}</div><div class="list-sub">${new Date(t.time).toLocaleString("ru-RU")}</div></div><div class="right"><div class="list-title">${money(t.total)}</div><div class="list-sub">${t.qty.toFixed(6)} × ${money(t.price)}</div></div></div>`).join(""):'<div class="empty">История сделок пока пуста.</div>'}
let toastTimer;function toast(m){let e=$("toast");e.textContent=m;e.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove("show"),2400)}
function trade(side){
 const p=prices[selected],amount=Number($("amount").value);if(!p){toast("Котировка пока недоступна");return}if(!Number.isFinite(amount)||amount<=0){toast("Введи корректную сумму");return}
 const fee=.001;
 if(side==="BUY"){if(amount>state.cash){toast("Недостаточно виртуальных средств");return}let q=amount*(1-fee)/p;state.cash-=amount;state.holdings[selected]=(state.holdings[selected]||0)+q;state.history.unshift({side,symbol:selected,qty:q,price:p,total:amount,time:Date.now()})}
 else{let q=amount/p,owned=state.holdings[selected]||0;if(q>owned){toast("Недостаточно монет для продажи");return}state.holdings[selected]=owned-q;state.cash+=amount*(1-fee);state.history.unshift({side,symbol:selected,qty:q,price:p,total:amount,time:Date.now()})}
 save();toast(side==="BUY"?"Демо-покупка выполнена":"Демо-продажа выполнена");
}
$("buy").onclick=()=>trade("BUY");$("sell").onclick=()=>trade("SELL");
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".panel").forEach(x=>x.classList.toggle("hidden",x.id!==b.dataset.tab));if(b.dataset.tab==="market")drawChart()});
document.querySelectorAll(".interval").forEach(b=>b.onclick=()=>{interval=b.dataset.interval;document.querySelectorAll(".interval").forEach(x=>x.classList.toggle("active",x===b));loadCandles()});
function setStatus(m,cls=""){let e=$("connection");e.textContent=m;e.className=(cls?cls+" ":"")+"small"}
async function loadPrices(){
 try{
  const url="https://data-api.binance.vision/api/v3/ticker/24hr?symbols="+encodeURIComponent(JSON.stringify(assets.map(a=>a.s.toUpperCase())));
  const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);const rows=await r.json();
  rows.forEach(d=>{let a=assets.find(x=>x.s.toUpperCase()===d.symbol);if(a){prices[a.symbol]=Number(d.lastPrice);changes[a.symbol]=Number(d.priceChangePercent)}});
  render();if(Object.keys(prices).length)setStatus("Рыночные цены обновлены","positive");
 }catch(e){setStatus("Не удалось получить цены: проверь сеть","negative")}
}
async function loadCandles(){
 if(chartBusy)return;chartBusy=true;candles=[];$("chartMessage").style.display="grid";$("chartMessage").textContent="Загружаем свечи…";
 try{
  const sym=selected+"USDT",url=`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${interval}&limit=100`;
  const r=await fetch(url,{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);const rows=await r.json();
  candles=rows.map(k=>({time:k[0],open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}));
  if(!candles.length)throw Error("No candles");$("chartMessage").style.display="none";drawChart();connectCandleStream();
 }catch(e){$("chartMessage").style.display="grid";$("chartMessage").textContent="Свечи недоступны. Попробуй обновить страницу."}
 finally{chartBusy=false}
}
function selectAsset(symbol){selected=symbol;render();loadCandles()}
function drawChart(){
 const canvas=$("candleChart"),wrap=canvas.parentElement;if(!wrap||!candles.length)return;
 const rect=wrap.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1),w=rect.width,h=rect.height;
 canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);let ctx=canvas.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const left=8,right=58,top=12,bottom=34,volH=38,plotW=w-left-right,plotH=h-top-bottom-volH;
 const visible=candles.slice(-65),lo=Math.min(...visible.map(c=>c.low)),hi=Math.max(...visible.map(c=>c.high)),pad=(hi-lo)*.08||hi*.001,min=lo-pad,max=hi+pad;
 const y=v=>top+(max-v)/(max-min)*plotH,step=plotW/visible.length,cw=Math.max(2,step*.62);
 ctx.font="10px -apple-system, sans-serif";ctx.textAlign="right";ctx.fillStyle="#8290a5";
 for(let i=0;i<5;i++){let yy=top+i*plotH/4,val=max-(max-min)*i/4;ctx.strokeStyle="#263142";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right+3,yy);ctx.stroke();ctx.fillText(val>=1000?val.toLocaleString("en-US",{maximumFractionDigits:0}):val.toPrecision(5),w-5,yy+3)}
 visible.forEach((c,i)=>{
  let x=left+i*step+step/2,up=c.close>=c.open,color=up?"#22c985":"#ff6475";
  ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y(c.high));ctx.lineTo(x,y(c.low));ctx.stroke();
  let yo=y(Math.max(c.open,c.close)),yb=y(Math.min(c.open,c.close)),bh=Math.max(1,yb-yo);
  ctx.fillStyle=color;ctx.fillRect(x-cw/2,yo,cw,bh);
  let vh=c.volume/(Math.max(...visible.map(v=>v.volume))||1)*volH;ctx.globalAlpha=.55;ctx.fillRect(x-cw/2,h-bottom-vh,cw,vh);ctx.globalAlpha=1;
 });
 const last=visible[visible.length-1];if(last){let yy=y(last.close);ctx.setLineDash([3,3]);ctx.strokeStyle=last.close>=last.open?"#22c985":"#ff6475";ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.setLineDash([])}
 ctx.textAlign="left";ctx.fillStyle="#8290a5";ctx.fillText(new Date(visible[0].time).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}),left,h-9);ctx.textAlign="right";ctx.fillText(new Date(last.time).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}),w-right,h-9);
 $("candleTime").textContent=interval+" · "+visible.length+" свечей";
}
function connectCandleStream(){
 if(socket){try{socket.close()}catch(e){}socket=null}
 clearTimeout(retryTimer);
 const stream=`${selected.toLowerCase()}usdt@kline_${interval}`;
 try{socket=new WebSocket(`wss://data-stream.binance.vision:443/ws/${stream}`)}catch(e){scheduleCandleReconnect();return}
 socket.onopen=()=>setStatus("Свечной график обновляется онлайн","positive");
 socket.onmessage=e=>{
  try{const d=JSON.parse(e.data),k=d.k;if(!k)return;let c={time:k.t,open:+k.o,high:+k.h,low:+k.l,close:+k.c,volume:+k.v};
   let idx=candles.findIndex(x=>x.time===c.time);if(idx>=0)candles[idx]=c;else{candles.push(c);if(candles.length>150)candles.shift()}
   prices[selected]=c.close;updatePriceLabels();drawChart();render();
  }catch(err){}
 };
 socket.onerror=()=>setStatus("Свечной поток временно недоступен","negative");
 socket.onclose=()=>scheduleCandleReconnect();
}
function scheduleCandleReconnect(){clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(document.visibilityState==="visible")connectCandleStream()},5000)}
window.addEventListener("resize",()=>drawChart());
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){loadPrices();if(!socket||socket.readyState>1)connectCandleStream()}});
render();loadPrices();loadCandles();setInterval(loadPrices,30000);
