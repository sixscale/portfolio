(function(g){
const norm=s=>String(s||'').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const rules={
trip1:[['такси','аэропорт'],['соглас','разреш','коорд','чек','аэропорт']],
trip2:[['командиров','поездк'],['отчет','сдать чек','передать чек']],
gear1:[['ноутбук','техник'],['заяв','получи','выда','заказ','запрос','попрос','оформ']],
gear2:[['ноутбук','комплект','техник','оборудован'],['верн','вернуть','возвр','сда','сдат']],
leave1:[['отпуск'],['сколько','когда','срок','заранее','дней','планиру','оформ','отмет','заплан','крайн']],
leave2:[['отпуск','отсутств'],['переда','замен','замещ','перед отъезд','перед уход','дела','задач']]
};
const stop=['зарплат','преми','погод','стоимост','сколько стоит','штраф','увольнен','закону','фриланс','декрет','деньги','денег','зарабат','пароль','директор','кафе','скидк','выходн','компенс','потер','укра','слома','ремонт','можно ли не','не нужно','не хочу','больнич','не соглас','работаю удал','оплат'];
function search(q,rows){const s=norm(q);if(!s||s.length<5||stop.some(w=>s.includes(w)))return{kind:'none'};const ranked=[];for(const row of rows){const groups=rules[row.id]||[];if(groups.length!==2)continue;const hits=groups.map(words=>words.filter(w=>s.includes(w)));if(hits.some(g=>!g.length))continue;if(row.id==='trip1'&&!s.includes('такси'))continue;const tokens=[...new Set(s.split(' ').filter(x=>x.length>3).map(x=>x.slice(0,4)))];let overlap=tokens.filter(t=>norm(row.heading+' '+row.quote).includes(t)).length;ranked.push({row,score:hits.flat().length*3+overlap});}ranked.sort((a,b)=>b.score-a.score);if(!ranked.length)return{kind:'none'};if(ranked[1]&&ranked[0].score-ranked[1].score<=1)return{kind:'ambiguous'};return {kind:'found',row:ranked[0].row};}
const api={norm,search};g.RegEngine=api;if(typeof module==='object')module.exports=api;})(globalThis);