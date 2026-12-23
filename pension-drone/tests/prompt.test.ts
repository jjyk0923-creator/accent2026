import { describe, expect, it } from 'vitest';
import { COURSES, getCourse } from '../src/lib/courses';
import { buildPrompt } from '../src/lib/prompt';

const base = { courseId: 'dive' as const, ending: '', keep: '', ratio: '9:16' as const, arrowCount: 0 };

describe('courses', () => {
  it('has the six courses, arrows only on orbit', () => {
    expect(COURSES.map((c) => c.id)).toEqual(['dive', 'rise', 'orbit', 'door', 'water', 'bbq']);
    expect(COURSES.filter((c) => c.arrows).map((c) => c.id)).toEqual(['orbit']);
    expect(getCourse('dive').taper).toBe('grow');
    expect(getCourse('door').taper).toBe('shrink');
  });
});

describe('buildPrompt', () => {
  it('always carries the rules and the chosen ratio', () => {
    for (const c of COURSES) {
      const p = buildPrompt({ ...base, courseId: c.id, ratio: '16:9' });
      expect(p).toContain(c.flight);
      for (const rule of ['절대 보이면 안 돼', '끊김 없는 한 번의 촬영', '사진과 똑같이', '음악, 목소리, 글자', '16:9'])
        expect(p).toContain(rule);
    }
  });
  it('omits sentences for blank input', () => {
    const p = buildPrompt({ ...base, ending: ' \n ', keep: '  ' });
    expect(p).not.toContain('마지막 장면');
    expect(p).not.toContain('특히');
  });
  it('flattens multi-line input into one sentence', () => {
    const p = buildPrompt({ ...base, ending: '바다와\n해안선', keep: '객실 2동\n\n나무 데크' });
    expect(p).toContain('마지막 장면: 바다와 해안선');
    expect(p).toContain('특히 그대로 둘 것: 객실 2동 나무 데크');
  });
  it('mentions white arrows only on orbit with arrows drawn', () => {
    expect(buildPrompt({ ...base, courseId: 'orbit', arrowCount: 2 })).toContain('흰 화살표');
    expect(buildPrompt({ ...base, courseId: 'orbit', arrowCount: 0 })).not.toContain('흰 화살표');
    expect(buildPrompt({ ...base, courseId: 'dive', arrowCount: 2 })).not.toContain('흰 화살표');
  });
});
