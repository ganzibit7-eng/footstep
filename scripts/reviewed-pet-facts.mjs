import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import Conditions from '../place-conditions.js';
import CourseInfo from '../course-info.js';

// Fingerprints cover the complete registration prose as shown under 등록 안내 원문.
// Only the separate source suffix and HTML whitespace differ between card and detail.
const landings=new Map([
 ['kto_new_20261111_2667888',{
  name:'김유정역 폐역',address:'강원특별자치도 춘천시 신동면 김유정로 1435',category:'공원관광',
  digest:'e491da61def8a53a7f13d8cdd5306675abfa2fe8f5013901e9dbc78e3a7a6cc9',
  url:'https://korean.visitkorea.or.kr/detail/rem_detail.do?cotid=21b9221d-bc4f-4071-964f-b9c508e6633e',
  facts:[['동반 구역','기차 내부 동반 불가 · 야외 공원과 산책로 동반 가능'],['필수 준비','목줄 착용 · 맹견은 입마개 필수'],['배변 처리','배변봉투 지참 및 배설물 처리 필수']]
 }],
 ['kto_new_20261020_2011963',{
  name:'동기간',address:'경기도 가평군 가평읍 보납로 459-158',category:'식당카페',
  digest:'17cec1278006b84bbdb7813f94164c1c2e8a5bf7353307abaa16852f833e11ec',
  url:'https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=6a344893-8200-413d-81d0-32ccb60e6399',
  facts:[['동반 구역','야외 방갈로 반려견 동반 가능'],['방문 전 확인','실내 온돌룸 동반 여부는 매장에 문의']]
 }],
 ['kto_1c9a8770-2bbd-4b23-8b87-00ba2388dba4',{
  name:'스타필드 코엑스몰',address:'서울특별시 강남구 영동대로 513 (삼성동)',category:'쇼핑',
  digest:'f41bb56e1ea4352dfce7ba64922f99d770ab3de4828a104b08b47deb2bbcbe63',
  url:'https://starfield.co.kr/coexmall/service/faq.do',restricted:true,
  facts:[['출입 제한','반려동물 동반 출입 원칙 금지'],['예외 조건','부득이한 경우 캐리어 이용 또는 목줄 착용 후 보호자가 직접 안고 이동'],['방문 전 확인','예외 적용 여부를 코엑스몰에 먼저 문의']]
 }]
]);
export function landingReview(item){
 const entry=landings.get(item.id);
 if(!entry||item.name!==entry.name||item.address!==entry.address||item.category!==entry.category)return null;
 const prose=CourseInfo.cleanDescription(item.description).replace(/\s+/g,' ').trim();
 if(createHash('sha256').update(prose).digest('hex')!==entry.digest)return null;
 return {...entry,checked:'2026-12-31',facts:entry.facts.map(([label,value])=>({label,value}))};
}

// Hand-reviewed short labels, tied to the exact published entry and its source text.
// Never apply them to another branch or after an update to the entry.
const snapshot=new Map(JSON.parse(readFileSync(new URL('../docs/expansion-20261229/batch.json',import.meta.url),'utf8')).facilities.map(r=>[r.id,r]));
const limits={
  2900247:['성수연방 나동 2층 매장'],
  2789984:['한화리조트 평창 2층 매장'],
  2874156:['해안로 280 1층 1호'],
  4041857:['3층 351호','체험 프로그램은 별도 문의'],
};
// Group exclusions with permissions so even the compact first line is qualified.
const reviewed={
  4158005:[['동반 숙소','천연 잔디 운동장 있음'],['예약 전 문의','객실별 마릿수·체중·추가 요금']],
  2836964:[['반려견 시설','반려견 전용 운동장'],['실내 좌석','동반 여부 문의']],
  126325:[['동반 조건','전 견종 가능 · 맹견은 입마개 필수'],['필수 준비','목줄 착용 · 배변봉투 지참']],
  2875801:[['동반 안내','반려동물 동반 가능'],['방문 전 문의','좌석·이동장 기준']],
  2739470:[['동반 구역','반려견 전용 공간 입장 가능'],['예약 안내','동반 가능 자리 지정']],
  4188003:[['동반 구역','야외 정원과 돔 텐트'],['실내 좌석','동반 여부 문의']],
  2913856:[['견종·크기 조건','8kg 이하 · 객실당 최대 2마리'],['동반 객실','지정 예약 · 체크인 시 확인'],['산책 준비','리드줄 필수']],
  2774026:[['동반 구역','횡성호수길 5구간 야외 산책로'],['필수 준비','인식표·리드줄·입마개'],['배변 처리','배변봉투·물티슈 지참']],
  3416220:[['동반 구역','야외 테라스만 가능 · 실내 불가'],['동반 수칙','목줄 상시 착용 · 배설물 처리']],
  3377145:[['동반 구역','교회 야외 공간에 한함'],['필수 준비','인식표·리드줄·입마개'],['배변 처리','배변봉투·물티슈 지참']],
  4171157:[['동반 구역','1층과 별관 가능 · 2층 출입 제한']],
  2857487:[['실내 동반 구역','10kg 이하 · 매너벨트와 기저귀 필수'],['야외 운동장','만 14세 이하 어린이 출입 불가']],
  3380159:[['동반 안내','반려견과 영화 관람 가능'],['부대시설','매점 등 출입 여부 문의']],
  2894340:[['반려동물 시설','유료 반려동물 욕실'],['이용 전 문의','매장 내 동반 구역']],
  2802732:[['동반 구역','별관과 귤밭 가능 · 본관 출입 금지'],['아동 동반','동의서 서명 필요']],
  2851546:[['동반 조건','펫티켓 준수 시 가능'],['방문 전 문의','이용 구역·이동장 기준']],
  4136009:[['동반 안내','반려견 동반 글램핑'],['예약 전 문의','텐트별 동반 조건·추가 요금']],
  3534237:[['견종·크기 조건','소형견만 동반 가능'],['예약 전 문의','숙박 구역·수영장 이용 제한']],
  3081654:[['동반 안내','캠핑장 반려견 동반 가능'],['예약 전 문의','글램핑·오토캠핑 구역별 허용 조건']],
  2752910:[['동반 안내','반려견 동반 캠핑 가능'],['예약 전 문의','사이트별 조건·체험 참여 여부']],
  2847197:[['동반 안내','반려견 동반 글램핑'],['예약 전 문의','텐트·수영장 이용 조건']],
  3490017:[['동반 안내','반려견 동반 가능'],['예약 전 문의','사이트별 연령 제한·동반 기준']],
  2907740:[['견종·크기 조건','9kg 이하 · 현장 측정'],['동반 마릿수','객실당 2마리 · 풀빌라 1·2동은 3마리'],['예약 전 문의','추가 요금·계절별 시설 운영']],
  136634:[['허용 객실','펫룸만 · 8kg 이하 소형견 최대 2마리'],['출입 제한','일반 객실·부대시설 출입 금지']],
  1362194:[['동반 구역','마운틴콘도 B동 펫룸만 · 8kg 이하 최대 2마리'],['동반 수칙','지정 객실 예약 · 객실 밖 리드줄 착용']],
  2909555:[['동반 안내','캠핑장 반려견 동반 가능'],['예약 전 문의','일반 객실·부대시설 출입 여부']],
  2801131:[['견종·크기 조건','소형견만 동반 가능'],['예약 전 문의','체중 기준·사이트별 출입 조건']],
  2908969:[['견종·크기 조건','소형견만 동반 가능'],['예약 전 문의','체중 기준·카라반 동반 구역']],
  2761794:[['동반 조건','접종 완료 소형견 1인당 2마리까지 · 맹견 불가'],['필수 준비','사전 문의·등록 필수 · 이동 시 리드줄'],['출입 제한','계곡·샤워실 출입 및 침구 공유 금지']],
  2761775:[['동반 조건','소형견만 · 계곡과 물놀이장 출입 금지']],
};

export function reviewedFacts(item){
 const operatorFacts=Conditions.evidence.operator(item)?.cardFacts;
 if(operatorFacts)return operatorFacts;
 const landing=landingReview(item);
 if(landing&&!Conditions.evidence.caution(item))return landing.facts;
 if(item.id==='pub1788410826322_158_i7gfy0'&&item.name==='반디빌리지'){
  const pet=item.petRows||Conditions.get(item);
  if(pet.some(r=>r.value.includes('12kg 미만의 소형견'))&&pet.some(r=>r.value.includes('소형견(10kg미만)까지 가능'))){
   return [{label:'체중 기준 상충',value:'10kg 미만·12kg 미만 표기 혼재 · 예약 전 재확인'}];
  }
 }
 const source=snapshot.get(item.id);
 if(!source||source.name!==item.name||source.address!==item.address||source.description!==item.description)return null;
 const id=item.id.split('_').pop();
 if(source.description.startsWith('식약처에 반려동물 동반 가능')){
  const [branch,extra]=limits[id]||[];
  return [{label:'식약처 등록',value:branch?'동반 등록 · '+branch:'반려동물 동반 가능 업소'},
   {label:'방문 전 문의',value:'동반 좌석·체중·이동장 기준'},...(extra?[{label:'체험',value:extra}]:[])];
 }
 return reviewed[id]?.map(([label,value])=>({label,value}))||null;
}

// The detail generator reads HTML fragments. Require the same source condition
// there too, including the official URL and date, before reusing the summary.
export function reviewedDetailFacts(id,name,address,description,petRows,panel){
 const [street,category]=address.split(' · ');
 const landing=landingReview({id,name,address:street,category:category?.replace('·',''),description});
 if(landing)return landing.facts;
 const source=snapshot.get(id);
 if(!source)return id==='pub1788410826322_158_i7gfy0'?reviewedFacts({id,name,petRows}):null;
 const [condition,reference]=source.description.split(' · 공식안내: ');
 const [url,date]=reference.split(' 확인일: ');
 if(description!==condition||!panel.replaceAll('&amp;','&').includes('href="'+url+'"')||!panel.includes(date))return null;
 return reviewedFacts({id,name,address:address.replace(/ · (?:식당카페|식당·카페|숙소|캠핑|공원관광|공원·관광|쇼핑)$/,''),description:source.description});
}
