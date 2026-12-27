'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const source=fs.readFileSync(path.join(__dirname,'../shared/ha-tools-energy-card-options.js'),'utf8');
const css=source.split('const narrowEnergyStyle = `')[1].split('`;')[0];
const chrome=process.env.CHROME_BIN;
test('compact comparisons retain their full text at 180 and 328 px',{skip:!chrome || !fs.existsSync(chrome)},()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eo413-comparison-'));
 const html=`<!doctype html><style>
 [data-energy-simple=compact]{max-height:248px;overflow:hidden;padding:12px 16px 16px;box-sizing:border-box}
 [data-energy-values]{display:flex;align-items:baseline;gap:8px;min-width:0}
 [data-energy-comparison]{margin-inline-start:auto;max-width:46%;font-size:12px;line-height:16px;text-align:end;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 ${css}</style><div id="results"></div><script>
 for(const width of [180,328])for(const phrase of ['+3.1% vs yesterday through 10:00 AM (6.4 kWh)','+3,1% w porównaniu z wczoraj do godziny 10:00 (6,4 kWh)']){
 const card=document.createElement('div');card.setAttribute('data-energy-simple','compact');card.style.width=width+'px';card.innerHTML='<div data-energy-values><div data-energy-primary>12.5 kWh</div><span data-energy-cost>14.00 EUR</span><span data-energy-comparison></span></div>';card.querySelector('[data-energy-comparison]').textContent=phrase;document.body.append(card);
 const comparison=card.querySelector('[data-energy-comparison]'),style=getComputedStyle(comparison),rect=comparison.getBoundingClientRect(),parent=card.getBoundingClientRect();
 const ok=style.display==='block'&&style.webkitLineClamp==='none'&&comparison.scrollHeight===comparison.clientHeight&&rect.left>=parent.left&&rect.right<=parent.right;
 document.querySelector('#results').append(document.createTextNode(ok?'PASS ':'FAIL '));
 }
 </script>`;
 const input=path.join(tmp,'test.html');fs.writeFileSync(input,html);
 const result=spawnSync(chrome,['--headless','--disable-gpu','--no-first-run',...(process.platform==='linux'?['--no-sandbox']:[]),`--user-data-dir=${path.join(tmp,'profile')}`,'--dump-dom',pathToFileURL(input).href],{encoding:'utf8',timeout:30000});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/<div id="results">PASS PASS PASS PASS <\/div>/);
});
