# 펜션 드론샷 도우미

펜션 사진에 비행 경로를 긋고, 그 이미지와 코스별 명령어를 AI 영상 도구에 넣기 위한 웹앱.
앱은 영상을 직접 만들지 않으며 사진을 어디로도 보내지 않습니다.

```bash
cd pension-drone
npm install
npm run dev      # http://127.0.0.1:3000
npm test
npm run build    # out/ 에 정적 파일 생성
```

- 코스와 명령어 문구: `src/lib/courses.ts`, `src/lib/prompt.ts`
- 휴대폰에서 쓰려면 `out/`을 HTTPS 정적 호스팅에 올려야 합니다(자동 복사·공유는 HTTPS에서 동작).
- AI는 사진에 없는 부분을 지어냅니다. 홍보에 쓰기 전에 실제 모습과 비교하세요.
