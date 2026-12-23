const { chromium } = require('playwright');
const CHROME='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
(async()=>{
const nav=await chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await nav.newPage({viewport:{width:1280,height:900}});
await p.goto('http://127.0.0.1:4179/olhar.html?pagina=livro&tema=cosmico&mestre',{waitUntil:'load'});
await p.waitForFunction('window.__prontoParaOlhar === true').catch(()=>{});
await p.waitForTimeout(1200);
console.log(JSON.stringify(await p.evaluate(()=>{
 const px=v=>Math.round(parseFloat(v)*10)/10;
 const r=document.querySelector('#root > main');
 const fora=[];
 for(const el of r.querySelectorAll('*')){
  const b=el.getBoundingClientRect();
  if(b.width>0&&b.height>0&&(b.left<0||b.right>innerWidth+1)) fora.push({cls:el.className?.toString().slice(0,34),tag:el.tagName,left:Math.round(b.left),right:Math.round(b.right),txt:(el.textContent||'').trim().slice(0,24)});
 }
 const sh=r.firstElementChild, s=getComputedStyle(sh);
 return {casca:{cls:sh.className,pad:`${px(s.paddingTop)} ${px(s.paddingRight)} ${px(s.paddingBottom)} ${px(s.paddingLeft)}`,ov:s.overflow,pos:s.position},foraDaTela:fora.slice(0,12),quantos:fora.length};
}),null,1));
await nav.close();})();
