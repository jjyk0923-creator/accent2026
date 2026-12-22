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
- 이 PC에서만 접속하는 용도입니다. 인터넷에 공개 배포하도록 만들지 않았습니다.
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
