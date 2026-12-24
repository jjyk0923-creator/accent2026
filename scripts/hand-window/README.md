# hand-window

두 손의 엄지·검지 끝을 네 꼭짓점으로 삼아, 그 창 안에 AI 변환 영상을 합성합니다.

## 설치
Python 3.10 이상과 ffmpeg가 필요합니다.

    pip install -r requirements.txt

화면 없는 Linux 서버에서는 `libegl1`, `libgles2` 패키지도 필요합니다.

손 인식 모델은 첫 실행 때 자동으로 내려받습니다.

## 사용
창만:

    python hand_window.py --original me.mp4 --window comic.mp4 -o out.mp4

18~23초에 배경 전체가 바뀌고 창 안에는 의상 버전:

    python hand_window.py --original me.mp4 --window comic.mp4 \
      --full comic.mp4 --window2 hero.mp4 --full-range 18-23 -o out.mp4

변환 영상은 원본과 같은 촬영본에서 만들고, 시작 시점과 속도가 같아야 합니다.
음성은 원본 것을 씁니다.

## 조절
| 옵션 | 증상 |
|---|---|
| `--debug` | 추적 위치 확인 |
| `--smooth 0.7` | 창이 떨릴 때 |
| `--smooth 0.2` | 창이 손보다 늦을 때 |
| `--hold 15` | 창이 깜빡일 때 |
| `--confidence 0.2` | 손을 자주 놓칠 때 |
| `--border 0` | 테두리 제거 |
