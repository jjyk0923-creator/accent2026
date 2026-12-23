import { type CourseId, getCourse } from './courses';

export type Ratio = '9:16' | '16:9';

export const AI_LABEL = '※ AI로 만든 연출 영상입니다. 실제 모습과 다를 수 있습니다.';

export const FIXES = [
  {
    title: '빨간 선이 영상에 보일 때',
    text: '선과 화살표는 촬영 지시일 뿐 실제로 없는 것이야. 첫 장면부터 끝까지 어떤 선이나 표시도 보이면 안 돼.\nDo not render any red line or arrow. No markings of any kind may appear in the video.',
  },
  {
    title: '건물 수나 모양이 달라질 때',
    text: '건물의 수, 모양, 위치는 사진과 똑같이 유지해. 새 건물이나 시설을 만들지 말고, 사진에 안 보이는 뒤쪽으로는 가지 마.',
  },
];

export interface PromptInput {
  courseId: CourseId;
  ending: string;
  keep: string;
  ratio: Ratio;
  arrowCount: number;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function buildPrompt({ courseId, ending, keep, ratio, arrowCount }: PromptInput): string {
  const course = getCourse(courseId);
  const arrows = course.arrows && arrowCount > 0;
  const lines = [
    `첨부한 펜션 사진 위에 드론 비행 경로를 빨간 선으로 그렸어. 화살촉이 도착 지점이야.${arrows ? ' 흰 화살표는 그 위치에서 카메라가 바라볼 방향이야.' : ''}`,
    '이 장소를 실제 FPV 드론으로 촬영한 것 같은 영상을 만들어 줘.',
    '',
    `[비행 코스: ${course.name}]`,
    course.flight,
    oneLine(ending) ? `마지막 장면: ${oneLine(ending)}` : null,
    '',
    '[꼭 지킬 것]',
    `- 빨간 선${arrows ? '과 흰 화살표' : ''}은 지시 표시라서 영상에는 절대 보이면 안 돼.`,
    '- 끊김 없는 한 번의 촬영으로 만들어.',
    '- 건물의 수, 모양, 색, 창문과 주변 풍경은 사진과 똑같이 해.',
    oneLine(keep) ? `- 특히 그대로 둘 것: ${oneLine(keep)}` : null,
    '- 자연스러운 햇빛과 속도감으로, 음악, 목소리, 글자는 넣지 마.',
    `- 화면 비율은 ${ratio === '9:16' ? '세로 9:16' : '가로 16:9'}.`,
  ];
  return lines.filter((line): line is string => line !== null).join('\n');
}
