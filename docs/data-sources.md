# 방언 자료 출처와 라이선스

조사일: 2026-11-22. 아래 판정은 웹 검색 결과에 근거한 **잠정 판정**이며, 공식 페이지에서 직접 확인한 것이 아니다. 대량 가져오기 전에 반드시 원문 약관을 확인한다.

## 사전 항목의 `source.name` 값

| `source.name` | 의미 | 라이선스 값 | 판정 |
|---|---|---|---|
| `manual-draft` | 이 프로젝트에서 직접 작성한 초안. 원어민 검수 전 | `project-owned` | 사용 가능 (검수 필요, `confidence: 'medium'`) |
| `urimalsaem` | 국립국어원 우리말샘 | `CC BY-SA 2.0 KR` | **조건부** |

## 후보별 판정

### 우리말샘 (opendict.korean.go.kr) — 조건부
- 근거: 위키 문서(2차 자료)에 따르면 별도 표시가 없는 한 CC BY-SA 2.0 KR이며 상업적 이용 포함 가능. 국립국어원 오픈API 안내에는 응답에 라이선스 유형 필드(`kr_gvrn_lcns_ty`)가 있다.
- 조건: 출처 표시 필수. **동일조건변경허락**이라 이 자료에서 파생한 사전 항목은 같은 조건으로 공개해야 할 수 있다. 앱 사전 데이터의 공개 여부와 충돌할 수 있다.
- 미확인: 방언 데이터 OpenAPI 자체의 이용 조건 페이지는 찾지 못했다.
- 확인한 URL:
  - https://kli.korean.go.kr/term/bbs/indexOpenApiInfo.do?lang=en
  - https://creativecommons.org/licenses/by-sa/2.0/kr/
  - https://wikiwand.com/en/articles/Urimalsaem

### 표준국어대사전 — 판정 보류
- 국립국어원 누리집의 부속 자료 페이지에는 공공누리 표시(제1유형 출처표시, AI 학습용 유형)가 있으나, **사전 본문 데이터**에 같은 조건이 적용되는지는 확인하지 못했다.
- 확인한 URL: https://www.korean.go.kr/front/etcData/etcDataView.do?etc_seq=31

### 공공데이터포털의 국립국어원 지역어·방언 말뭉치 — 판정 보류
- 데이터셋별 이용허락범위 항목을 직접 확인해야 한다. 이번 조사에서는 해당 데이터셋 페이지를 찾지 못했다.
- 확인한 URL: https://www.data.go.kr/ugs/selectPortalPolicyView.do

## 결정 (1차 개발)

1. 자동 대량 가져오기는 하지 않는다. 공식 약관 확인 전에는 `urimalsaem` 출처 항목을 넣지 않는다.
2. 사전은 직접 작성한 `manual-draft` 항목으로 시작하고, 원어민 검수 후 `confidence`를 올린다.
3. 우리말샘 사용 여부는 사용자가 공식 약관과 동일조건변경허락의 영향을 확인한 뒤 결정한다. (미결 과제)
