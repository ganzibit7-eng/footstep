import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../detail-editorial.js',import.meta.url),'utf8');
function element(tagName,innerText=''){
 return {tagName,innerText,textContent:innerText,children:[],handlers:{},
  append(...nodes){this.children.push(...nodes);},setAttribute(){},removeAttribute(){},
  addEventListener(type,fn){this.handlers[type]=fn;},focus(){this.focused=true;},select(){this.selected=true;}};
}
function render({kind='stay',denied=false,missing,visit=[],canonical='https://balzaguk.com/places/one/?private=secret#x'}={}){
 const title=element('H1','방문할 숙소'),conditions=element('SECTION');
 conditions.append(element('H2','반려견과 숙박하기'),element('DIV','허용 객실\n지정 객실만 이용, 10kg 미만'),element('P','공용 공간 이용 조건 미확인'));
 if(missing)conditions.append(missing);
 const hours=element('LI','운영시간\n토요일 전화 확인');hours.querySelector=()=>element('SPAN','운영시간');
 const row={querySelector:s=>element(s,s==='dt'?'동반 자료':'2026-12-04')};
 const links=['안산시 농업정책과','mailto:contact@example.com','https://balzaguk.com/#register','https://operator.example/pets','https://operator.example/pets'].map(href=>({getAttribute:()=>href}));
 const page={dataset:{detailKind:kind},
  querySelector:s=>({'#detail-conditions':conditions,'.detail-heading h1':title,'.detail-heading .detail-address':element('P','확인 주소 1')})[s],
  querySelectorAll(s){
   if(s==='.detail-trust span,.detail-critical')return [element('SPAN','동반 안내 상충 · 재확인 필요')];
   if(s.startsWith('#detail-visit '))return [hours,...visit.map(([label,value])=>{
    const item=element('LI',label+'\n'+value);item.querySelector=()=>element('SPAN',label);return item;
   })];
   if(s.startsWith('#detail-sources .detail-proof-dates'))return [row];
   if(s.startsWith('#detail-sources .detail-source-links'))return links;
   return [];
  }
 };
 let copied;
 vm.runInNewContext(script,{URL,document:{querySelector:s=>s==='[data-detail-template]'?page:{href:canonical},createElement:t=>element(t.toUpperCase())},
  window:{isSecureContext:true},navigator:{clipboard:{async writeText(value){if(denied)throw Error('denied');copied=value;}}}});
 const [button,feedback,manual]=conditions.children.find(el=>el.className==='detail-visit-note')?.children||[];
 return {button,feedback,manual,copied:()=>copied,click:()=>button.handlers.click()};
}

test('visit memo retains qualifications, warnings, scope, dates and clean sources',async()=>{
 const ui=render();await ui.click();const text=ui.copied();
 for(const part of ['방문할 숙소','확인 주소 1','지정 객실만 이용, 10kg 미만','공용 공간 이용 조건 미확인','동반 안내 상충','토요일 전화 확인','동반 자료 2026-12-04','방문일의 출입·운영 여부'])assert.ok(text.includes(part),part);
 assert.equal(text.split('https://operator.example/pets').length-1,1);
 assert.ok(text.endsWith('https://balzaguk.com/places/one/'));
 assert.doesNotMatch(text,/private|mailto|#register|안산시 농업정책과|방문 메모 복사/);
 assert.ok(ui.manual.hidden);assert.equal(ui.button.disabled,false);
});
test('visit memo keeps closures, seasonal schedules and location distinctions on both copy paths',async()=>{
 const fields=[['쉬는 날','설날·추석 전날과 당일 휴무'],['상세 위치','카페 111 · 놀이터 107'],['운영일','화~일'],
  ['운영기간','3~11월'],['주문 마감','19:30'],['주차','예약 차량만'],['예약방법','전화'],['예약','필수']];
 const visit=[...fields,fields[0],['안전시설현황','소화기 5대']];
 const ui=render({visit}),manual=render({visit,denied:true});await ui.click();await manual.click();
 assert.equal(ui.copied(),manual.manual.value);
 for(const field of fields)assert.equal(ui.copied().split(field.join('\n')).length,2,field[0]);
 assert.doesNotMatch(ui.copied(),/소화기/);
});
test('clipboard refusal exposes the same memo for manual selection',async()=>{
 const expected=render();await expected.click();const ui=render({denied:true});await ui.click();
 assert.equal(ui.manual.value,expected.copied());assert.equal(ui.manual.hidden,false);
 assert.ok(ui.manual.readOnly&&ui.manual.focused&&ui.manual.selected);assert.match(ui.feedback.textContent,/복사해 주세요/);
});
test('a missing structured field does not override an explicit weight restriction in the operator text',async()=>{
 const statement='견종·체중 기준 · 추가요금 항목은 미확인입니다.';
 const missing=element('P','방문 전 문의 '+statement);
 missing.classList={contains:name=>name==='detail-unconfirmed'};
 missing.append(element('STRONG','방문 전 문의'),element('SPAN',statement));
 const ui=render({missing});await ui.click();
 assert.ok(ui.copied().includes('지정 객실만 이용, 10kg 미만'));
 assert.ok(ui.copied().includes('별도 항목에서 확인되지 않은 정보\n견종·체중 기준 · 추가요금'));
 assert.ok(!ui.copied().includes(statement));assert.ok(ui.copied().includes('공용 공간 이용 조건 미확인'));
 const original=render({missing:element('P',statement)});await original.click();
 assert.ok(original.copied().includes(statement));
});
test('memo appears only for matching venue detail types and canonical links',()=>{
 for(const kind of ['dining','stay','camping','park','retail','place'])assert.ok(render({kind}).button);
 for(const kind of ['course','amenity','professional'])assert.equal(render({kind}).button,undefined);
 for(const canonical of ['https://elsewhere.example/places/one/','https://balzaguk.com/courses/c1/','https://visitor@balzaguk.com/places/one/'])assert.equal(render({canonical}).button,undefined);
});

for(const file of ['detail-editorial.js','route-experience.js'])test(file+' copies addresses without a legacy category and offers manual copy when blocked',async()=>{
 const button=element('BUTTON'),status=element('P');status.dataset={};
 const page={querySelector:s=>s==='[data-detail-status]'?status:null,querySelectorAll:s=>s==='[data-copy-address]'?[button]:[]};
 let copied,denied=false;
 const document={querySelector:()=>page,createElement:tag=>({...element(tag.toUpperCase()),style:{}})};
 vm.runInNewContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{
  document,window:{isSecureContext:true},navigator:{clipboard:{async writeText(value){if(denied)throw Error();copied=value;}}}
 });
 const address='경기도 양주시 장흥면 호국로550번길 111';
 for(const category of ['식당카페','식당·카페','숙소','캠핑','공원관광','공원·관광','쇼핑']){
  button.dataset={copyAddress:address+' · '+category};
  await button.handlers.click();assert.equal(copied,address);assert.equal(button.disabled,false);
 }
 button.dataset.copyAddress=address+' · 2층';
 await button.handlers.click();assert.equal(copied,address+' · 2층');
 denied=true;button.dataset.copyAddress=address+' · 식당카페';
 await button.handlers.click();const manual=status.children[0];
 assert.equal(manual.value,address);assert.ok(manual.readOnly&&manual.focused&&manual.selected);
 assert.equal(button.disabled,false);assert.match(status.textContent,/선택해 복사/);
});
