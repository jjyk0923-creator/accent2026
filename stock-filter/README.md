# 종목필터 (개인용)

장 마감 후 한국투자증권(KIS) Open API 데이터로 **기사 → 차트 → 수급** 세 관문을 통과한 종목을 골라 SQLite에 저장하고, 로컬 웹 화면에서 근거와 이후 수익률을 보여 주는 앱입니다. 정보 제공용이며 투자 권유가 아닙니다.

## 준비

```bash
cd stock-filter
npm install
cp .env.example .env   # KIS_APP_KEY, KIS_APP_SECRET 입력. 처음에는 모의투자 키와 기본 KIS_BASE_URL 사용
```

⚠️ **첫 실행 전에** `docs/kis-api-notes.md`의 "미검증" 항목(API 경로, TR ID, 응답 필드)을 KIS 공식 문서와 대조하세요. 틀린 값은 `src/kis/endpoints.ts`와 `tests/fixtures/kis/`만 고치면 됩니다.

## 사용

| 명령 | 하는 일 |
|---|---|
| `npm run scan` | 후보 풀을 모아 세 관문을 판정하고 오늘 날짜로 저장 (장 마감 후 실행). 같은 날 다시 실행하면 결과가 교체됩니다 |
| `npm run backfill` | 지난 선별 종목의 1/5/10영업일 뒤 수익률을 채움 |
| `npm run dev` | 화면 실행 (http://localhost:3000). `/` 후보, `/stock/날짜/코드` 상세, `/history` 이력 |
| `npm test` | 테스트 |

화면 맨 위에 노란 경고가 보이면 일부 또는 전체 종목 조회가 실패한 스캔입니다. "후보 없음"과 다릅니다.

## 판정 기준 조정

`config/criteria.json`에서 바꿉니다. 코드 수정은 필요 없습니다. 초기값은 영상의 논리를 옮긴 임의의 값이므로 `/history`의 수익률로 검증하며 조정하세요. 표본이 10건 미만이면 통계는 참고용입니다.

| 항목 | 의미 |
|---|---|
| `news.lookbackDays`, `goodKeywords`, `badKeywords` | 최근 N일 내 기사 중 호재 키워드가 있고 악재 키워드가 없어야 통과 |
| `chart.closeTolerancePct`, `volumeAvgDays`, `volumeRatioMin` | 기사일 이후 종가가 기사일 종가 아래로 가지 않고, 최신 거래량이 N일 평균의 몇 배 이상 |
| `flow.days` | 최근 N일 기관+외국인 순매수 합이 양수이고 개인은 음수 |
| `pool.*Top` | 거래량/등락률 순위 상위 몇 개를 후보로 삼을지 |
| `backfill.horizonsDays` | 수익률을 기록할 영업일 수 |

## 알아둘 한계

- 키와 `data/token.json`, `data/*.db`는 git에 올라가지 않습니다. 키는 `.env`에만 두세요.
- 스캔 날짜는 실행한 날(KST)의 달력일입니다. 휴장일에 실행하면 직전 영업일 데이터가 그 날짜로 저장됩니다.
- 뉴스 API가 종목별 제목만 주는지, 얼마나 과거까지 주는지는 확인하지 못했습니다. 기사 관문의 정확도는 이에 좌우됩니다.
