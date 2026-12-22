// 허용 목록 방식: 여기에 맞지 않는 라이선스(SA, NC, ND, 알 수 없음)는 모두 제외한다.
const ALLOWED = /^(cc0( 1\.0)?|pdm|public domain|cc by \d(\.\d)?( [a-z]{2,4})?|pexels)$/i;

export function isAllowed(label: string): boolean {
  return ALLOWED.test(label.trim());
}

export function attribution(i: { title: string; creator: string; license: string; licenseUrl: string; pageUrl: string }): string {
  const by = i.creator ? ` by ${i.creator}` : '';
  const url = i.licenseUrl ? ` (${i.licenseUrl})` : '';
  return `"${i.title}"${by}, ${i.license}${url}, ${i.pageUrl}`;
}
