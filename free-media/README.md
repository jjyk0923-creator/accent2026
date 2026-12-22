# free-media

무료 라이선스 이미지·영상을 검색해 내려받는 로컬 웹앱.

```bash
cd free-media
npm install
cp .env.example .env.local   # 키 입력 (아래 참고)
npm run dev                  # http://127.0.0.1:3000
```

- 소스: Openverse(이미지), Wikimedia Commons, Pexels. 키가 없으면 Pexels만 빠집니다.
- 표시하는 라이선스: 퍼블릭 도메인, CC0, CC BY, Pexels.
- CC BY 파일은 "출처 복사" 문구를 함께 표기해야 합니다.
- 라이선스는 올린 사람이 표시한 정보입니다. 초상권·상표는 따로 확인하세요.
- Openverse와 Wikimedia는 키 없이 쓰면 요청 횟수 제한이 있습니다(Openverse 응답 헤더 기준 검색 하루 10회). 한도에 걸리면 화면에 안내가 뜹니다.

## 키

`.env.local`에 넣고 서버를 다시 시작합니다. 둘 다 무료입니다.

- `PEXELS_API_KEY`: https://www.pexels.com/api/
- `OPENVERSE_CLIENT_ID`, `OPENVERSE_CLIENT_SECRET` (선택, 요청 한도를 늘립니다):

```bash
curl -X POST https://api.openverse.org/v1/auth_tokens/register/ \
  -H "Content-Type: application/json" \
  -d '{"name": "앱 이름(남과 겹치지 않게)", "description": "personal media search", "email": "내 이메일"}'
```

응답의 `client_id`와 `client_secret`은 다시 볼 수 없으니 바로 저장합니다. 메일로 온 인증 링크를 눌러야 한도가 늘어납니다.

## 비밀번호와 배포

- `npm run build && npm start`와 배포 환경에서는 `APP_PASSWORD`(12자 이상)가 없으면 모든 접속을 막습니다. `npm run dev`에서는 없어도 됩니다.
- 접속하면 브라우저가 로그인 창을 띄웁니다. 사용자 이름은 아무거나, 비밀번호는 `APP_PASSWORD`를 넣습니다.
- Netlify에서는 18MB가 넘는(또는 크기를 알 수 없는) 파일은 원본 주소로 이동합니다. 열린 화면에서 길게 눌러 저장하세요.
- 로그인 시도 횟수 제한은 없으니 길고 추측하기 어려운 비밀번호를 쓰세요.
