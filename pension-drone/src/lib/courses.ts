export type CourseId = 'dive' | 'rise' | 'orbit' | 'door' | 'water' | 'bbq';
/** grow: 가늘게→굵게(다가옴), shrink: 굵게→가늘게(멀어짐) */
export type Taper = 'grow' | 'shrink';

export interface Course {
  id: CourseId;
  name: string;
  fits: string;
  howTo: string;
  taper: Taper;
  arrows: boolean;
  flight: string;
}

export const COURSES: Course[] = [
  {
    id: 'dive', name: '하늘에서 급강하', fits: '펜션 전경, 바닷가 숙소', taper: 'grow', arrows: false,
    howTo: '사진 위쪽 하늘에서 시작해 건물 앞을 스치고 옆으로 빠져나가게 그으세요.',
    flight: '건물보다 훨씬 높은 하늘에서 내려다보며 출발해. 지붕 쪽으로 빠르게 내려오다가 건물 앞을 가까이 스치고 옆으로 시원하게 빠져나가.',
  },
  {
    id: 'rise', name: '뒤로 솟아오르기', fits: '경치가 좋은 숙소, 마지막 장면', taper: 'grow', arrows: false,
    howTo: '창문이나 간판 바로 앞에서 시작해 앞으로 나왔다가 하늘로 올라가게 그으세요.',
    flight: '창문 가까이에서 건물을 바라보며 출발해. 건물을 계속 바라본 채로 뒤로 물러나면서 높이 올라가, 펜션과 주변 경치가 한눈에 들어오게 해.',
  },
  {
    id: 'orbit', name: '돌면서 올라가기', fits: '건물 모양을 보여주고 싶을 때', taper: 'shrink', arrows: true,
    howTo: '앞마당에서 시작해 건물 옆을 돌아 지붕 위에서 끝나게 그으세요. 흰 화살표로 카메라가 볼 방향을 표시할 수 있어요.',
    flight: '마당에서 낮게 출발해 선을 따라 건물 옆을 돌면서 천천히 올라가. 건물을 계속 화면에 두고, 마지막에는 지붕 위 높은 곳에서 내려다봐.',
  },
  {
    id: 'door', name: '문 뚫고 들어가기', fits: '객실, 카페동, 로비', taper: 'shrink', arrows: false,
    howTo: '문 앞 바닥에서 시작해 열린 문 한가운데에서 끝나게 그으세요.',
    flight: '바닥 가까이 낮게 날아 열린 문 가운데로 그대로 들어가. 멈추지 말고 실내의 가구 사이를 부드럽게 지나가.',
  },
  {
    id: 'water', name: '물 위 스치기', fits: '계곡, 호수, 바다 옆', taper: 'shrink', arrows: false,
    howTo: '물 위 가장 앞쪽에서 시작해 물길을 따라가다 하늘로 올라가게 그으세요.',
    flight: '수면에 닿을 듯 낮고 빠르게 물길을 따라가다가, 부드럽게 솟아올라 펜션과 주변 풍경을 보여줘.',
  },
  {
    id: 'bbq', name: '바비큐 사이로 날기', fits: '바비큐장, 조식 상차림', taper: 'shrink', arrows: false,
    howTo: '그릇 사이 빈 곳을 지나 가장 자랑하고 싶은 음식에서 끝나게 그으세요.',
    flight: '아주 작은 드론이 식탁 위를 날듯이, 그릇 사이를 낮게 빠져나가 마지막 음식 위에서 가까이 머물러. 김과 연기는 자연스럽게.',
  },
];

export const getCourse = (id: CourseId): Course => COURSES.find((c) => c.id === id)!;
