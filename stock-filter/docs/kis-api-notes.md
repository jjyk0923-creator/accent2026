# KIS Open API 메모

작성일: 2026-11-30. **상태: 대부분 미검증.**

이 문서를 작성한 세션에서는 KIS 호스트(`openapi.koreainvestment.com`, `openapivts.koreainvestment.com`, `apiportal.koreainvestment.com`)에 접속할 수 없었고(프록시 차단), 공식 샘플 저장소(`koreainvestment/open-trading-api`)도 접근 범위 밖이었다. 아래 "미검증" 항목은 기억에 근거한 값이므로 **실제 키로 처음 스캔하기 전에 공식 문서와 대조해야 한다.** 틀린 값은 `src/kis/endpoints.ts`와 `tests/fixtures/kis/`만 고치면 된다.

## 확인된 것 (검색 결과)
- 투자자별 매매동향 TR `FHKST01010900`은 이름과 달리 **일자별 시계열**을 돌려준다. 장중에 호출하면 첫 행이 당일이 아니라 전 거래일일 수 있고, 당일 확정치는 장 종료 후에 나온다. → 스캔은 장 마감 후에 실행하고, `output[0]`을 당일로 가정하지 말고 날짜 필드로 판단한다. (출처: https://algolab.co.kr/blog/kis-api-investor-frgn-orgn-net-buy-2026)
- 공식 포털: https://apiportal.koreainvestment.com/apiservice-apiservice , 공식 샘플: https://github.com/koreainvestment/open-trading-api

## 미검증 (구현이 가정한 값)
| 용도 | 경로 | TR ID |
|---|---|---|
| 토큰 발급 | `POST /oauth2/tokenP` (body: grant_type, appkey, appsecret → access_token, expires_in) | - |
| 거래량 순위 | `/uapi/domestic-stock/v1/quotations/volume-rank` | `FHPST01710000` |
| 등락률 순위 | `/uapi/domestic-stock/v1/ranking/fluctuation` | `FHPST01700000` |
| 종목 뉴스 제목 | `/uapi/domestic-stock/v1/quotations/news-title` | `FHKST01011800` |
| 기간별 시세(일봉) | `/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice` | `FHKST03010100` |
| 투자자별 매매동향 | `/uapi/domestic-stock/v1/quotations/inquire-investor` | `FHKST01010900` |

- 호출 제한: 실전 초당 약 20건, 모의 초당 약 2건으로 기억한다 (미검증). 클라이언트의 `minIntervalMs`로 조절한다.
- 토큰: 유효 24시간, 발급 횟수 제한이 있는 것으로 기억한다 (미검증). 그래서 캐시 파일에 보관해 재사용한다.
- 뉴스 API가 종목별 조회를 지원하는지, 얼마나 과거까지 주는지는 확인하지 못했다. 스펙 7장의 위험 항목이다.
