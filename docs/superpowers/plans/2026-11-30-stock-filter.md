# 종목필터 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 장 마감 후 KIS Open API 데이터로 기사, 차트, 수급 세 관문을 통과한 종목을 SQLite에 저장하고, 로컬 웹 화면에서 근거와 이후 수익률을 보여 주는 개인용 앱을 만든다.

**Architecture:** `npm run scan`이 KIS에서 후보 풀을 모아 종목별 데이터를 받아 순수 함수 판정기(gates)로 판정하고 결과를 DB에 저장한다. Next.js 화면은 DB를 읽기만 한다. `npm run backfill`은 과거 선별 종목의 N일 후 종가로 수익률을 채운다.

**Tech Stack:** Next.js, TypeScript, better-sqlite3, zod, vitest, tsx. 모두 `stock-filter/` 폴더의 독립 프로젝트(기존 방언 번역기와 같은 스택, 별도 package.json).

**Spec:** `docs/superpowers/specs/2026-11-30-stock-filter-design.md`

## Global Constraints

- 위치: 저장소의 `stock-filter/` 폴더. 기존 `src/`, `tests/`, 루트 `package.json`은 수정하지 않는다.
- 키(앱키, 시크릿키)는 `stock-filter/.env`에만 둔다 (`KIS_APP_KEY`, `KIS_APP_SECRET`, `KIS_BASE_URL`). 코드, 픽스처, 로그, 커밋에 넣지 않는다.
- API 키는 조회 용도로만 쓴다. 주문 관련 API는 호출하지 않는다.
- 판정 기준은 `config/criteria.json`에만 둔다. 코드에 수치를 하드코딩하지 않는다.
- 판정 함수(gates, report)는 순수 함수다. 시간, 네트워크, DB에 접근하지 않는다.
- 결과 문구는 정보 제공이다. "추천", "매수하세요" 같은 표현을 쓰지 않고, 모든 화면에 "정보 제공용이며 투자 권유가 아님"을 표시한다.
- 데이터를 못 가져온 경우는 "후보 없음"이 아니라 실패/부분 실패로 저장하고 화면에 표시한다.
- 공유 기능, 로그인, 자동 매매, 장중 스캔은 만들지 않는다.

## Review Focus

1. 일봉이 20개 미만이거나 비어 있는 종목(신규 상장, 거래정지): 크래시하지 않고 차트 관문 탈락과 사유를 기록한다. (Task 4)
2. 뉴스가 0건인 종목: 기사 관문 탈락과 사유 "기사 없음"을 기록한다. (Task 4)
3. 호재와 악재 키워드가 같이 있는 제목(예: "계약 해지"): 악재 우선으로 탈락한다. (Task 4)
4. 같은 날 스캔을 두 번 실행: 결과가 중복 저장되지 않고 마지막 실행으로 교체된다. (Task 6, 7)
5. 일부 종목 조회 실패나 토큰/호출 제한 오류: 스캔이 멈추지 않고, 실패 종목 수와 사유가 `scan_runs`에 기록되고 화면에 표시된다. (Task 7, 9)

---

### Task 1: 프로젝트 골격과 판정 기준 설정

**Files:**
- Create: `stock-filter/package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.mjs`, `.env.example`, `.gitignore`
- Create: `stock-filter/config/criteria.json`
- Create: `stock-filter/src/domain/types.ts`, `src/domain/criteria.ts`
- Test: `stock-filter/tests/domain/criteria.test.ts`

**Interfaces:**
- Produces (`src/domain/types.ts`):
  - `Candle = { date: string /*YYYYMMDD*/; open; high; low; close; volume: number }`
  - `NewsItem = { date: string; title: string }`
  - `FlowDay = { date: string; individual: number; institution: number; foreign: number }` (순매수 수량)
  - `Criteria` (아래 criteria.json과 같은 모양, zod 스키마에서 추론)
  - `GateResult = { pass: boolean; reason: string; metrics: Record<string, number | string> }`
- Produces (`src/domain/criteria.ts`): `loadCriteria(path?: string): Criteria` — 기본 경로 `config/criteria.json`, zod로 검증하고 실패 시 필드명이 든 에러를 던진다.

- [ ] **Step 1: 실패하는 테스트 작성** — `loadCriteria()`가 기본 파일을 읽어 `news.lookbackDays === 3`, `chart.volumeAvgDays === 20`, `flow.days === 5`를 돌려주는지, 필수 필드가 빠진 임시 JSON이면 에러 메시지에 필드명이 포함되는지.
- [ ] **Step 2: 실행해 실패 확인** — `cd stock-filter && npx vitest run tests/domain/criteria.test.ts` → FAIL.
- [ ] **Step 3: 골격과 `loadCriteria` 구현** — 스택은 위와 같고 스크립트는 `dev`, `build`, `test`, `scan`(`tsx scripts/scan.ts`), `backfill`(`tsx scripts/backfill.ts`)을 둔다. `config/criteria.json` 초기값:
  ```json
  { "news": { "lookbackDays": 3,
      "goodKeywords": ["수주","계약","흑자","승인","허가","공급","투자 유치","특허"],
      "badKeywords": ["해지","적자","취소","횡령","소송","유상증자","거래정지"] },
    "chart": { "volumeAvgDays": 20, "volumeRatioMin": 1.5, "closeTolerancePct": 0 },
    "flow": { "days": 5 },
    "pool": { "volumeRankTop": 30, "fluctuationRankTop": 30 },
    "backfill": { "horizonsDays": [1, 5, 10] } }
  ```
- [ ] **Step 4: 실행해 통과 확인** — 같은 명령 → PASS. 루트 저장소의 기존 `npm test`도 영향이 없는지 확인한다.
- [ ] **Step 5: 커밋** — `feat(stock-filter): scaffold and criteria config`

### Task 2: KIS API 사실 확인, 토큰, HTTP 클라이언트

**Files:**
- Create: `stock-filter/docs/kis-api-notes.md`
- Create: `stock-filter/src/kis/token.ts`, `src/kis/client.ts`
- Test: `stock-filter/tests/kis/client.test.ts`

**Interfaces:**
- Consumes: 환경 변수 `KIS_APP_KEY`, `KIS_APP_SECRET`, `KIS_BASE_URL`
- Produces:
  - `getAccessToken(deps: { fetch: typeof fetch; now: () => number; cachePath: string }): Promise<string>` — 캐시 파일(`data/token.json`, gitignore)의 토큰이 유효하면 재사용하고, 만료 임박이면 재발급한다.
  - `createKisClient(deps: { fetch; getToken: () => Promise<string>; sleep: (ms: number) => Promise<void>; minIntervalMs: number }): { get<T>(path: string, trId: string, params: Record<string, string>): Promise<T> }` — 호출 간 최소 간격을 지키고, 호출 제한 응답이면 지수 백오프로 최대 3회 재시도하며, 그래도 실패하면 `KisError(code, message)`를 던진다.

- [ ] **Step 1: 공식 문서로 사실 확인** — 한국투자증권 KIS Developers 문서에서 다음을 확인해 `docs/kis-api-notes.md`에 URL과 함께 기록한다: 토큰 발급 경로와 유효시간, 거래량 순위, 등락률 순위, 종목 뉴스 제목, 기간별 시세(일봉), 투자자별 매매동향 각 API의 경로, TR ID, 파라미터, 응답 필드, 실전/모의 호출 제한. 문서가 이 계획의 전제(스펙 7장)와 다르면(예: 뉴스를 종목별로 못 받음) **구현을 멈추고** 사용자에게 알린다.
- [ ] **Step 2: 접속 가능 여부 확인** — 이 세션에서 KIS 호스트에 접속이 되는지 확인해 같은 문서에 기록한다. 막혀 있으면 이후 Task는 픽스처만으로 진행한다.
- [ ] **Step 3: 실패하는 테스트 작성** — 가짜 fetch/sleep으로: 유효한 캐시 토큰이면 발급 요청을 하지 않음, 만료면 재발급, 호출 제한 응답 2회 후 성공하면 결과를 돌려주고 sleep이 호출됨, 4회 연속 실패하면 `KisError`.
- [ ] **Step 4: 실행해 실패 확인**
- [ ] **Step 5: `getAccessToken`, `createKisClient` 구현** — 헤더 구성(`authorization`, `appkey`, `appsecret`, `tr_id`)은 Step 1의 문서를 따른다.
- [ ] **Step 6: 통과 확인 후 커밋** — `feat(stock-filter): KIS token and rate-limited client`

### Task 3: KIS 엔드포인트와 응답 정규화

**Files:**
- Create: `stock-filter/src/kis/endpoints.ts`
- Create: `stock-filter/tests/fixtures/kis/*.json` (Task 2 문서의 응답 필드를 따른 샘플. 실제 응답이 있으면 값은 익명화/축약해 사용, 키/계좌 정보 금지)
- Test: `stock-filter/tests/kis/endpoints.test.ts`

**Interfaces:**
- Consumes: `createKisClient(...)`의 반환 타입 `KisClient`, `Candle`, `NewsItem`, `FlowDay`
- Produces (모두 `client: KisClient`를 첫 인자로 받음):
  - `fetchPoolCandidates(client, top: { volume: number; fluctuation: number }): Promise<{ code: string; name: string }[]>` — 두 순위의 합집합, 중복 제거, 코드 오름차순
  - `fetchNews(client, code: string): Promise<NewsItem[]>`
  - `fetchCandles(client, code: string, count: number): Promise<Candle[]>` — 날짜 오름차순
  - `fetchFlow(client, code: string, days: number): Promise<FlowDay[]>` — 날짜 오름차순

- [ ] **Step 1: 실패하는 테스트 작성** — 가짜 `KisClient`가 픽스처를 돌려주면: 풀이 합집합/중복 제거/정렬되는지, 숫자 문자열(`"12,300"`, 빈 문자열)이 숫자로 변환되는지, 일봉이 날짜 오름차순인지, 응답 `rt_cd !== "0"`이면 `KisError`인지.
- [ ] **Step 2: 실행해 실패 확인**
- [ ] **Step 3: 네 함수 구현** — 파싱은 응답 → 도메인 타입 변환만 담당하는 작은 내부 함수로 분리한다.
- [ ] **Step 4: 통과 확인 후 커밋** — `feat(stock-filter): KIS endpoints and response normalization`

### Task 4: 세 관문 판정기

**Files:**
- Create: `stock-filter/src/domain/gates.ts`
- Test: `stock-filter/tests/domain/gates.test.ts`

**Interfaces:**
- Consumes: `Criteria`, `Candle`, `NewsItem`, `FlowDay`, `GateResult`
- Produces:
  - `judgeNews(news: NewsItem[], criteria: Criteria['news'], today: string): GateResult & { newsDate?: string }` — `today` 기준 최근 `lookbackDays` 영업일(날짜 기준 달력일로 근사) 내 제목만 대상. 악재 키워드가 하나라도 있으면 탈락(사유에 해당 제목과 키워드), 호재 키워드가 없으면 탈락, 통과 시 가장 이른 호재 기사 날짜를 `newsDate`로 돌려준다.
  - `judgeChart(candles: Candle[], newsDate: string, criteria: Criteria['chart']): GateResult` — 통과 조건: 기사일 이후(기사일 포함) 모든 종가가 기사일 종가 × (1 − `closeTolerancePct`/100) 이상이고, 최신 거래량 ÷ 직전 `volumeAvgDays`일 평균 ≥ `volumeRatioMin`. metrics에 `volumeRatio`, `returnSinceNewsPct`를 담는다.
  - `judgeFlow(flow: FlowDay[], criteria: Criteria['flow']): GateResult` — 최근 `days`일 합계에서 (기관+외국인) > 0 이고 개인 < 0 이면 통과. metrics에 `institution`, `foreign`, `individual` 합계.

- [ ] **Step 1: 실패하는 테스트 작성** — 각 함수별로 통과 1건, 탈락 1건과 함께 Review Focus 1~3을 고정한다:
  - 일봉 `[]`, 일봉 19개: `judgeChart`가 던지지 않고 `pass:false`, reason에 "데이터 부족".
  - 뉴스 `[]`: `judgeNews`가 `pass:false`, reason "기사 없음".
  - 제목 `"삼성 대형 수주 계약 해지"`: 호재(수주, 계약)와 악재(해지)가 함께 있어도 `pass:false`.
  - `judgeFlow`: 데이터가 `days`보다 적으면 `pass:false`, reason "데이터 부족". 기관+외국인 합이 0이면 탈락.
  - 동일 입력 두 번 호출 시 결과가 deep-equal (순수성).
- [ ] **Step 2: 실행해 실패 확인**
- [ ] **Step 3: 구현** — 모든 reason은 한국어 한 문장으로, 사용자가 화면에서 탈락 이유로 읽을 수 있게 쓴다.
- [ ] **Step 4: 통과 확인 후 커밋** — `feat(stock-filter): news, chart and flow gates`

### Task 5: 시나리오 리포트 서술

**Files:**
- Create: `stock-filter/src/domain/report.ts`
- Test: `stock-filter/tests/domain/report.test.ts`

**Interfaces:**
- Consumes: `GateResult`(세 개)
- Produces: `buildScenario(gates: { news: GateResult; chart: GateResult; flow: GateResult }): string` — 세 관문의 metrics 수치만 문장 템플릿에 넣어 3~4문장 서술을 만든다. 없는 수치는 문장에서 빼고, "추천", "매수" 단어를 포함하지 않는다.

- [ ] **Step 1: 실패하는 테스트 작성** — 세 관문 통과 입력에서 결과에 `returnSinceNewsPct` 값이 문자열로 들어 있고, `/추천|매수하/` 에 매치되지 않음. 일부 metrics가 비어 있어도 던지지 않음.
- [ ] **Step 2: 실행해 실패 확인 → Step 3: 구현 → Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(stock-filter): template scenario report`

### Task 6: SQLite 저장소

**Files:**
- Create: `stock-filter/src/db/db.ts`
- Test: `stock-filter/tests/db/db.test.ts` (`:memory:` DB 사용)

**Interfaces:**
- Consumes: `GateResult`
- Produces (`openDb(path: string): Db`, 스키마는 `openDb`에서 생성):
  - 타입 `StockResult = { code; name; passNews: boolean; passChart: boolean; passFlow: boolean; passed: boolean; news: GateResult; chart: GateResult; flow: GateResult; scenario: string | null; error: string | null }`
  - `Db.saveScan(date: string, run: { status: 'ok' | 'partial' | 'failed'; errorCount: number; note: string }, results: StockResult[]): void` — 한 트랜잭션에서 해당 날짜의 기존 `scan_runs`, `results`, 그 날짜 종목의 `returns`를 지우고 새로 쓴다.
  - `Db.listDates(): { date: string; status: string; errorCount: number; passedCount: number }[]` — 최신순
  - `Db.listResults(date: string): StockResult[]` — 통과 종목 먼저
  - `Db.getResult(date: string, code: string): StockResult | undefined`
  - `Db.saveReturn(date: string, code: string, horizonDays: number, close: number, returnPct: number): void`
  - `Db.listReturns(): { date; code; name; horizonDays; returnPct }[]`
  - `Db.listPendingReturns(horizons: number[], asOf: string): { date; code; horizonDays }[]` — 통과 종목 중 아직 저장되지 않은 (날짜, 기간) 조합

- [ ] **Step 1: 실패하는 테스트 작성** — 저장 후 `listResults`가 같은 값을 돌려줌(JSON 필드 왕복), 같은 날짜로 `saveScan`을 두 번 하면 결과 행이 중복되지 않고 마지막 것으로 교체됨(Review Focus 4), `listDates`가 실패 건수를 돌려줌, `listPendingReturns`가 이미 저장된 조합을 제외함.
- [ ] **Step 2: 실행해 실패 확인 → Step 3: 구현(better-sqlite3, 동기 API) → Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(stock-filter): sqlite store`

### Task 7: 스캔 오케스트레이터와 CLI

**Files:**
- Create: `stock-filter/src/scan/scan.ts`, `scripts/scan.ts`
- Test: `stock-filter/tests/scan/scan.test.ts`

**Interfaces:**
- Consumes: Task 3의 네 `fetch*` 함수, Task 4의 `judge*`, Task 5의 `buildScenario`, Task 6의 `Db`, `Criteria`
- Produces: `runScan(deps: { client: KisClient; db: Db; criteria: Criteria; today: string; log: (m: string) => void }): Promise<{ status: 'ok' | 'partial' | 'failed'; errorCount: number; passed: number }>`
  - 풀 조회 실패면 `failed`로 저장하고 종료. 종목별 실패는 그 종목의 `error`에 기록하고 계속 진행, 하나라도 실패면 `partial`. 관문은 기사 → 차트 → 수급 순으로 평가하되 앞 관문이 탈락해도 나머지 필요한 호출은 건너뛰고 해당 관문은 "평가 안 함"으로 기록해 호출 수를 줄인다.
  - `scripts/scan.ts`는 `.env`를 읽어 실제 의존성을 조립하고 요약(통과 수, 실패 수)을 출력한다. 키가 없으면 어떤 환경 변수가 없는지 알리고 종료 코드 1.

- [ ] **Step 1: 실패하는 테스트 작성** — 가짜 client/endpoints로: (a) 통과 종목 1, 탈락 종목 1이면 DB에 둘 다 저장되고 `passed` 1, (b) 한 종목의 `fetchCandles`가 던지면 그 종목 `error` 기록, `status: 'partial'`, 나머지 종목은 처리됨(Review Focus 5), (c) 풀 조회가 던지면 `status: 'failed'`로 `scan_runs`에 저장, (d) 같은 `today`로 두 번 실행해도 `listResults` 행 수가 같음(Review Focus 4).
- [ ] **Step 2: 실행해 실패 확인 → Step 3: 구현 → Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(stock-filter): scan orchestrator and CLI`

### Task 8: 수익률 채우기

**Files:**
- Create: `stock-filter/src/scan/backfill.ts`, `scripts/backfill.ts`
- Test: `stock-filter/tests/scan/backfill.test.ts`

**Interfaces:**
- Consumes: `Db.listPendingReturns`, `Db.saveReturn`, `fetchCandles`, `Candle`
- Produces: `runBackfill(deps: { client: KisClient; db: Db; criteria: Criteria; today: string }): Promise<{ saved: number; skipped: number }>` — 선별일 종가 대비 N영업일 뒤 종가의 수익률(%)을 계산한다. N영업일 뒤 일봉이 아직 없으면 저장하지 않고 `skipped`에 센다(미래 값을 만들어 내지 않는다).

- [ ] **Step 1: 실패하는 테스트 작성** — 선별일 종가 100, 5일 뒤 110이면 `returnPct === 10`. 5일 뒤 일봉이 없으면 `saved` 0, `skipped` 1.
- [ ] **Step 2~4: 실패 확인, 구현, 통과 확인 → Step 5: 커밋** — `feat(stock-filter): return backfill`

### Task 9: 웹 화면

**Files:**
- Create: `stock-filter/src/app/layout.tsx`, `page.tsx`, `stock/[date]/[code]/page.tsx`, `history/page.tsx`, `globals.css`
- Create: `stock-filter/src/components/Disclaimer.tsx`, `GateBadge.tsx`, `ScanStatus.tsx`
- Test: `stock-filter/tests/components/ui.test.tsx`

**Interfaces:**
- Consumes: `openDb`, `Db.listDates/listResults/getResult/listReturns`
- Produces: 서버 컴포넌트 페이지 (`export const dynamic = 'force-dynamic'`). 모든 페이지는 `Disclaimer`를 렌더한다.
  - `/`: 날짜 선택(최신 기본), 해당 날짜 통과 종목 목록, 그 아래 탈락 종목 접기 목록(어느 관문에서 탈락했는지). 날짜의 `status`가 `ok`가 아니면 `ScanStatus`가 "일부 종목 조회 실패 N건" 또는 "스캔 실패"를 눈에 띄게 표시한다. 스캔 기록이 없으면 `npm run scan` 안내.
  - `/stock/[date]/[code]`: 기사, 차트, 수급 각 관문의 통과 여부, 사유, 수치와 시나리오 서술.
  - `/history`: 선별 종목의 1/5/10일 후 수익률 표와 평균. 표본이 10건 미만이면 "표본이 적어 참고용" 문구.

- [ ] **Step 1: 실패하는 테스트 작성** — `Disclaimer`가 "투자 권유가 아님"을 렌더, `ScanStatus`가 `partial`일 때 실패 건수를 표시하고 `ok`일 때 경고를 표시하지 않음, `GateBadge`가 통과/탈락을 텍스트로도 구분(색에만 의존하지 않음).
- [ ] **Step 2: 실행해 실패 확인 → Step 3: 구현** — 모바일 우선이 아니어도 되지만 좁은 창에서 가로 스크롤이 생기지 않게 한다.
- [ ] **Step 4: 통과 확인 후 브라우저로 확인** — 픽스처 기반 샘플 스캔을 임시 DB에 넣고 `npm run dev`로 세 페이지를 열어 목록, 상세, 부분 실패 경고가 보이는지 Playwright 스크린샷으로 확인한다.
- [ ] **Step 5: 커밋** — `feat(stock-filter): web views`

### Task 10: 사용 문서와 최종 검증

**Files:**
- Create: `stock-filter/README.md`
- Modify: `docs/superpowers/specs/2026-11-30-stock-filter-design.md` (Task 2에서 확인한 사실로 7장 갱신)

- [ ] **Step 1: README** — 키 설정(`.env.example` 복사), `npm run scan`, `npm run backfill`, `npm run dev`, 기준 조정 방법(`config/criteria.json`), 모의/실전 `KIS_BASE_URL` 차이, 샘플 데이터로 화면 확인하는 방법.
- [ ] **Step 2: 전체 검증** — `cd stock-filter && npm test && npx tsc --noEmit && npm run build` 모두 성공. 루트에서 `npm test`도 기존과 같은 결과인지 확인한다.
- [ ] **Step 3: 시크릿 점검** — `git grep -nE "KIS_APP_(KEY|SECRET)=.+"`이 `.env.example` 외에 값이 든 줄을 찾지 않는지 확인한다.
- [ ] **Step 4: 커밋** — `docs(stock-filter): usage and spec update`
