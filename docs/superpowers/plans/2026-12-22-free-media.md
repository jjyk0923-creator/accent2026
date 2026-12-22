# free-media Implementation Plan

> **For agentic workers:** use superpowers:executing-plans. Executed natively in this session.

**Goal:** 무료 라이선스 이미지·영상을 검색하고 내려받는 로컬 웹앱.
**Architecture:** `free-media/` 독립 Next.js 앱. 서버가 소스 API를 호출해 공통 `Item`으로 정리하고 라이선스를 거른다. 다운로드는 `source + id`를 받아 서버가 다시 조회한 뒤 중계한다.
**Tech Stack:** Next.js, React, TypeScript, vitest
**Spec:** docs/superpowers/specs/2026-12-22-free-media-design.md

## Global Constraints
- 허용: 퍼블릭 도메인, CC0, CC BY, Pexels. SA/NC/ND/알 수 없음 제외.
- `PEXELS_API_KEY`는 서버에서만 읽는다.
- 루트 방언 번역기는 tsconfig exclude 한 줄 외에 수정하지 않는다.

## Review Focus
- 한 소스만 실패 → 나머지 결과 + 실패한 소스 표시
- `CC BY-SA` 등이 `CC BY`로 통과하지 않음
- 다운로드로 임의 URL·내부 주소를 요청할 수 없음(리다이렉트 포함)
- 제목·작성자 누락, HTML이 섞인 작성자 → 깨지지 않고 평문
- 빈 검색어·잘못된 kind → 400

## Tasks
1. **라이선스·소스** (`src/lib/license.ts`, `src/lib/sources.ts`, `tests/sources.test.ts`)
   - `Item {source,id,kind,title,creator,license,licenseUrl,pageUrl,thumbUrl,fileUrl}`
   - `isAllowed(label): boolean`, `attribution(item): string`
   - `search(q, kind, {fetch, pexelsKey}): Promise<{items, errors: {source,message}[]}>`
   - `lookup(source, id, kind, deps): Promise<Item | null>`
2. **API 경로** (`src/lib/handlers.ts`, `src/app/api/{search,download}/route.ts`, `tests/handlers.test.ts`)
   - `handleSearch(url, deps): Promise<Response>`, `handleDownload(url, deps): Promise<Response>`
3. **화면** (`src/app/page.tsx`, `layout.tsx`, `globals.css`) — 검색, 결과 카드, 다운로드, 출처 복사. `next build`와 브라우저 확인.
4. **문서** (`free-media/README.md`)

각 작업: 실패하는 테스트 → 구현 → 통과 → 커밋.
