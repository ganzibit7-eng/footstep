/* Public course facts. Source check means document review, not an on-site inspection. */
(function(root){
  'use strict';
  const SOURCES = {
    'www.hessegarden.com':'헤세의 정원',
    'www.premiumoutlets.co.kr':'신세계사이먼',
    'www.starfield.co.kr':'스타필드',
    'animal.gg.go.kr':'경기도 동물보호복지플랫폼',
    "home.ehyundai.com":"현대백화점",
    "www.data.go.kr":"공공데이터포털",
    "func.seoul.go.kr":"서울특별시",
    'gocamping.or.kr':'한국관광공사 고캠핑',
    'www.gocamping.or.kr':'한국관광공사 고캠핑',
    'gil.seoul.go.kr':'서울시',
    'www.foodsafetykorea.go.kr':'식품안전나라',
    'korean.visitseoul.net':'서울관광재단',
    'www.durunubi.kr':'한국관광공사 두루누비',
    'durunubi.kr':'한국관광공사 두루누비',
    'korean.visitkorea.or.kr':'한국관광공사',
    'api.visitkorea.or.kr':'한국관광공사 공개 관광정보',
    'conlab.visitkorea.or.kr':'한국관광공사 관광콘텐츠랩',
    'www.herbnara.com':'허브나라농원',
    'skyranch.co.kr':'대관령 하늘목장',
    'access.visitkorea.or.kr':'한국관광공사 열린관광',
    'botanicpark.seoul.go.kr':'서울식물원·푸른수목원',
    'www.insiseol.or.kr':'인천시설공단',
    'dangdangmap.net':'강원관광재단',
    'sjfmc.or.kr':'세종시설관리공단',
    'www.suwon.go.kr':'수원시',
    'www.busan.go.kr':'부산광역시',
    'itour.incheon.go.kr':'인천광역시 인천투어',
    'hdmc.hcf.or.kr':'화성특례시 관광 안내',
    'gyeongju.go.kr':'경주시 문화관광',
    'www.ulsan.go.kr':'울산광역시 관광 안내',
    'www.usc.go.kr':'의성군 의성펫월드',
    'www.dforest.co.kr':'강아지숲',
    'gnews.gg.go.kr':'경기도',
    'sports.seoul.go.kr':'서울시 체육포털',
    'hangang.seoul.go.kr':'서울시 미래한강본부',
    'gis.gyeongnam.go.kr':'경상남도 반려동물 여행지도',
    'nodeul.org':'노들섬 운영기관',
    'www.incheon.go.kr':'인천광역시',
    'artvalley.pcfac.or.kr':'포천도시공사 포천아트밸리',
    'www.visitjeju.net':'제주관광공사',
    'm.visitjeju.net':'제주관광공사',
    'fpcs.co.kr':'프레이저 플레이스 센트럴 서울',
    'www.utopmarina.com':'유탑 마리나 호텔',
    'booking.oakwoodpremier.co.kr':'오크우드 프리미어 인천',
    'www.visitbusan.net':'부산시 관광 안내',
    'visitbusan.net':'부산시 관광 안내'
  };
  function trustedURL(description,field,hosts){
    const match=String(description||'').match(new RegExp(field+':\\s*(https:\\/\\/[^\\s]+)','i'));
    if(!match)return '';
    try{const u=new URL(match[1]);return u.protocol==='https:'&&!u.username&&!u.password&&hosts.includes(u.hostname)?u.href:'';}catch{return '';}
  }
  function sourceURL(description){return trustedURL(description,'공식안내',Object.keys(SOURCES));}
  function mapURL(description){return sourceURL(description)?trustedURL(description,'공식지도',['map.seoul.go.kr']):'';}
  function checkedDate(description){
    if(!sourceURL(description))return '';
    const value=String(description||'').match(/확인일:\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    if(!value)return '';
    const date=new Date(value+'T00:00:00Z');
    return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value?value:'';
  }
  function provider(description){const url=sourceURL(description);return url?SOURCES[new URL(url).hostname]:'';}
  function cleanDescription(description){
    const raw=String(root.PlaceConditions?.correctDescription?.(description)||description||'');
    return sourceURL(raw)?raw.replace(/\s*(?:·\s*)?(?:공식안내|확인일|공식소요|공식지도|위치출처):[\s\S]*$/,'').trim():raw;
  }
  function officialMinutes(description){
    if(!sourceURL(description))return null;
    const value=String(description||'').match(/공식소요:\s*(\d+)\s*분/)?.[1];
    const n=value?Number(value):null;
    return Number.isFinite(n)&&n>0&&n<=1440?n:null;
  }
  function walkTime(description,distance){
    const official=officialMinutes(description);
    if(official!==null)return {minutes:official,official:true};
    const raw=String(distance||'').toLowerCase().replaceAll(',','');
    const value=raw.match(/(\d+(?:\.\d+)?)/);
    const km=value?Number(value[1])*(raw.includes('m')&&!raw.includes('km')?0.001:1):null;
    return {minutes:Number.isFinite(km)&&km>0?Math.max(5,Math.round(km/4*60)):null,official:false};
  }
  function cardTitle(course){
    const original=String(course?.name||'이름 없는 코스').trim();
    // Display only: never mutate the canonical name used by search and photo matching.
    let title=original.replace(/^(?:서울특별시|서울|부산광역시|부산|대구광역시|대구|울산광역시|울산)\s+/, '');
    const partial=/\s*(?:\(공식 GPX 제공 구간\)|GPX (?:선택 )?구간)\s*$/.test(title);
    title=title.replace(/\s*(?:\(공식 GPX 제공 구간\)|GPX (?:선택 )?구간)\s*$/, '').replace(/보행로 산책 코스$/, '보행로');
    return {title:title||original,partial,extent:partial?'제공 구간 '+String(course.distance||'').trim():''};
  }
  const api=Object.freeze({sourceURL,mapURL,checkedDate,provider,cleanDescription,officialMinutes,walkTime,cardTitle});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CourseInfo=api;
})(typeof globalThis!=='undefined'?globalThis:this);
