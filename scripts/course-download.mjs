import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const review = JSON.parse(readFileSync(new URL('./course-downloads.json', import.meta.url), 'utf8'));
const differences = {
  'nonstandard-segments': '두루누비 파일의 구간 형식이 표준 GPX와 다릅니다.',
  structure: '발자국 지도와 두루누비 파일의 구간 구성 또는 좌표 수가 다릅니다.',
  coordinates: '발자국 지도와 두루누비 파일의 경로 좌표가 다릅니다.',
};

function fileControl(id, route) {
  const row = review.routes[id];
  if (!row || route.proposed || route.segment || route.provider !== '두루누비 공식 GPX' ||
      route.source !== row.source || !Array.isArray(route.parts)) return '';
  const digest = createHash('sha256').update(JSON.stringify(route.parts)).digest('hex');
  if (digest !== row.geometrySha256) return '';

  if (row.difference && differences[row.difference]) {
    const [year, month, day] = review.checked.split('-').map(Number);
    return '<p class="detail-verification" data-official-route-file="1">' +
      differences[row.difference] + ' 아래 공식 코스 안내를 확인해 주세요. ' +
      '<time datetime="' + review.checked + '">' + year + '년 ' + month + '월 ' + day + '일 대조</time></p>';
  }
  if (!row.download) return '';
  const url = new URL(row.download);
  if (url.origin !== 'https://www.durunubi.kr' || url.pathname !== '/download' ||
      url.searchParams.get('course_id') !== new URL(row.source).searchParams.get('crs_idx')) return '';
  return '<p data-official-route-file="1"><a class="detail-button" data-official-gpx-download href="' +
    url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;') +
    '" referrerpolicy="no-referrer">공식 경로 파일 받기 (.gpx)</a></p>';
}

export function officialCourseFile(html) {
  // Strip previously generated controls first, so revisions fail closed on a second build.
  html = html.replace(/<p\b[^>]* data-official-route-file="1"[^>]*>[\s\S]*?<\/p>/g, '');
  const id = html.match(/rel="canonical" href="https:\/\/balzaguk\.com\/courses\/([^/"?#]+)\/"/)?.[1];
  if (!review.routes[id]) return html;
  return html.replace(/(<script type="application\/json" id="detail-route-data">)([\s\S]*?)(<\/script>)/,
    (whole, open, payload) => {
      let route;
      try { route = JSON.parse(payload); } catch { return whole; }
      return whole + fileControl(id, route);
    });
}
