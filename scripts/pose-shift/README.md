# pose-shift

포즈 사진·영상의 배경을 지우고 만화 배경, 스티커 테두리, 효과음, 분신, 제목을 입혀
9:16 영상을 만듭니다.

## 설치
Python 3.11 이상, ffmpeg, 한글 글꼴이 필요합니다.

    pip install -r requirements.txt

누끼 모델은 첫 실행 때 자동으로 내려받습니다.

## 촬영
`poses` 폴더에 `01.jpg`, `02.jpg`처럼 이름 순서대로 12~16개를 넣습니다. 짧은 영상도 됩니다.

- 단색 벽 앞, 밝은 곳, 배경과 다른 색 옷
- 전신이 화면 안에 다 들어오게 (머리와 발이 잘리지 않게)
- 서기, 앉기, 점프, 손 뻗기, 주먹을 카메라 앞으로, 뒤돌아보기 등 크게 다르게
- 점프 포즈는 연속 촬영

## 실행
    python pose_shift.py poses --title "내 이름" --music song.mp3 -o out.mp4

## 손 창 인트로 붙이기
두 손을 벌리는 영상 `hands.mp4`를 찍고, 창 안에 POSE SHIFT가 보이게 합니다.

    python pose_shift.py poses -o body.mp4
    python ../hand-window/hand_window.py --original hands.mp4 --window body.mp4 -o intro.mp4
    python pose_shift.py poses --intro intro.mp4 --music song.mp3 -o final.mp4

## 조절
| 옵션 | 내용 |
|---|---|
| `--bpm` | 음악 빠르기. 포즈가 이 박자에 맞춰 바뀜 |
| `--beats 2` | 포즈를 두 배 길게 |
| `--color "#FF5A8A"` | 포인트 색 |
| `--sfx "콰앙,휙"` | 효과음 글자 |
| `--rumble`, `--title` | 분신 장면 글자, 마지막 글자 |
| `--font` | 글꼴 파일 |
| `--cute` | 파스텔 배경, 하트, 반짝이. 효과음이 포즈마다 뜸 |
| `--model isnet-general-use` | 손에 든 물건까지 남기기 |
