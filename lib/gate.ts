/** Runs before the page is drawn. Telegram opens the shop at the same address as the landing page and marks it in the part after `#`.
 *  Only then is Telegram's script fetched: where Telegram is blocked it would hold the landing page up. `?app` opens the shop without Telegram, for `npm run local`. */
export const GATE = `(function(){var w=window,q=new URLSearchParams(location.search),s="";try{s=sessionStorage.getItem("__telegram__initParams")||""}catch(e){}
if(!/tgWebApp/.test(location.hash+s)&&!w.TelegramWebviewProxy&&!q.has("panel")&&!q.has("pay")&&!q.has("app"))return;
document.documentElement.classList.add("tg");w.__tg=new Promise(function(ok){var x=document.createElement("script");x.src="https://telegram.org/js/telegram-web-app.js";x.onload=x.onerror=function(){ok()};document.head.appendChild(x)})})()`;
