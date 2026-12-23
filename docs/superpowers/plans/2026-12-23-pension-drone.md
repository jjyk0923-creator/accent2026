# 펜션 드론샷 도우미 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 펜션 사진에 비행 경로를 긋고, 그 이미지와 코스별 명령어를 가져가는 휴대폰용 정적 웹앱을 만든다.

**Architecture:** 코스 데이터·명령어 조립·선 계산은 순수 함수(`src/lib`)로 두고, 화면은 클라이언트 컴포넌트 한 페이지다. 서버 코드와 네트워크 요청이 없다.

**Tech Stack:** Next.js 16 (`output: 'export'`), React 19, TypeScript 7, vitest 5. `free-media/`와 같은 버전.

**Spec:** `docs/superpowers/specs/2026-12-23-pension-drone-design.md`

## Global Constraints

- 새 폴더 `pension-drone/`. 루트 `tsconfig.json`의 `exclude`에 추가한다.
- 화면 글은 모두 한국어. 명령어 문구는 새로 쓴다.
- 저장 이미지 긴 변 최대 2048px, 작은 사진은 키우지 않는다.
- AI 표기 문구: `※ AI로 만든 연출 영상입니다. 실제 모습과 다를 수 있습니다.`
- 사진을 어디로도 전송하지 않는다.

## Review Focus

- 화면 크기와 원본 크기가 다른 큰 사진: 손가락 위치에 선이 정확히 그려진다 (`toImagePoint`, Task 1).
- 선을 그은 뒤 코스를 바꿈: 굵기가 새 코스를 따르고 흰 화살표는 '돌면서 올라가기'에서만 저장·언급된다 (Task 1).
- 공백·줄바꿈만 입력: 해당 문장이 빠지고, 여러 줄 입력은 한 문장이 된다 (Task 1).
- 사진을 바꿈: 이전 선이 남지 않는다 (Task 2 브라우저 확인).
- 긋는 중 두 번째 손가락이 닿거나 화면이 스크롤됨: 선이 튀지 않는다 (Task 2 브라우저 확인).

---

### Task 1: 코스, 명령어, 선 계산

**Files:**
- Create: `pension-drone/{package.json,tsconfig.json,next.config.mjs,vitest.config.ts}`
- Create: `pension-drone/src/lib/{courses,prompt,path}.ts`
- Test: `pension-drone/tests/{prompt,path}.test.ts`
- Modify: `tsconfig.json`

**Interfaces (Produces):**
- `courses.ts`: `type CourseId = 'dive'|'rise'|'orbit'|'door'|'water'|'bbq'`; `type Taper = 'grow'|'shrink'`; `interface Course { id; name; fits; howTo; taper; arrows: boolean; flight: string }`; `COURSES: Course[]`; `getCourse(id: CourseId): Course`
- `prompt.ts`: `type Ratio = '9:16'|'16:9'`; `buildPrompt(i: { courseId; ending: string; keep: string; ratio: Ratio; arrowCount: number }): string`; `AI_LABEL`; `FIXES: { title: string; text: string }[]`
- `path.ts`: `interface Point {x;y}`; `pathLength(p)`; `isTooShort(p, min)`; `smooth(p, step): Point[]` (양 끝점 유지); `widthAt(t, taper, base)` (grow: 0.35×→1.6×); `arrowHead(p, size): [Point,Point,Point] | null` (첫 점이 끝점); `fitSize(w, h, max=2048)`; `toImagePoint(client: Point, rect: {left,top,width,height}, size: {width,height}): Point` (이미지 안으로 제한); `visibleArrows<T>(courseId, arrows: T[]): T[]` (orbit만, 최대 3)

- [ ] **Step 1:** 위 규칙과 Review Focus를 고정하는 테스트를 `tests/`에 쓴다.
- [ ] **Step 2:** `npm test` → 모듈이 없어 FAIL.
- [ ] **Step 3:** `src/lib`를 구현한다.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: pension-drone courses, prompt and path logic`

### Task 2: 화면

**Files:**
- Create: `pension-drone/src/lib/render.ts`
- Create: `pension-drone/src/app/{layout.tsx,page.tsx,globals.css}`
- Create: `pension-drone/src/components/{DrawCanvas,CopyButton}.tsx`
- Create: `pension-drone/README.md`

**Interfaces (Consumes):** Task 1 전부.
**Produces:**
- `render(ctx, image: HTMLImageElement, size, stroke: Point[], arrows: Point[][], taper: Taper): void`
- `<DrawCanvas image taper stroke arrows mode onStroke onArrow canvasRef />` (`mode: 'path'|'arrow'`)
- `<CopyButton text label />` (복사 실패 시 직접 복사 안내)

- [ ] **Step 1:** 설계의 화면 ①~⑥과 오류 처리를 구현한다.
- [ ] **Step 2:** `npm run typecheck && npm test && npm run build` → 통과, `out/index.html` 생성. 루트에서 `npx tsc --noEmit` → 통과.
- [ ] **Step 3:** Playwright(휴대폰 크기)로 코스 선택→업로드→긋기→저장→복사, 잘못된 파일, 사진 교체, 코스 변경을 확인하고 화면을 눈으로 본다.
- [ ] **Step 4:** Commit `feat: pension-drone helper page` 후 push.
