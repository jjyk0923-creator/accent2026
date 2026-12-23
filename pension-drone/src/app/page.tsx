'use client';
import { type ChangeEvent, useRef, useState } from 'react';
import { CopyButton } from '@/components/CopyButton';
import { DrawCanvas, type Mode } from '@/components/DrawCanvas';
import { type CourseId, COURSES, getCourse } from '@/lib/courses';
import { type Point, visibleArrows } from '@/lib/path';
import { AI_LABEL, buildPrompt, FIXES, type Ratio } from '@/lib/prompt';

export default function Page() {
  const [courseId, setCourseId] = useState<CourseId>('dive');
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [stroke, setStroke] = useState<Point[]>([]);
  const [arrows, setArrows] = useState<Point[][]>([]);
  const [mode, setMode] = useState<Mode>('path');
  const [ending, setEnding] = useState('');
  const [keep, setKeep] = useState('');
  const [ratio, setRatio] = useState<Ratio>('9:16');
  const [saveError, setSaveError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latestLoad = useRef(0);

  const course = getCourse(courseId);
  const shownArrows = visibleArrows(courseId, arrows);
  const hasStroke = stroke.length > 1;
  const prompt = buildPrompt({ courseId, ending, keep, ratio, arrowCount: shownArrows.length });

  function chooseCourse(id: CourseId) {
    setCourseId(id);
    setMode('path');
  }

  function clearLines() {
    setStroke([]);
    setArrows([]);
    setMode('path');
  }

  function loadPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ticket = ++latestLoad.current;
    const url = URL.createObjectURL(file);
    const next = new Image();
    next.onload = () => {
      URL.revokeObjectURL(url);
      if (ticket !== latestLoad.current) return;
      setImage(next);
      setPhotoError('');
      clearLines();
    };
    next.onerror = () => {
      URL.revokeObjectURL(url);
      if (ticket !== latestLoad.current) return;
      setPhotoError('이 파일은 열 수 없어요. JPG나 PNG 사진으로 바꿔서 올려 주세요.');
    };
    next.src = url;
  }

  function saveImage() {
    setSaveError('');
    canvasRef.current?.toBlob(async (blob) => {
      if (!blob) return setSaveError('이미지를 만들지 못했어요. 더 작은 사진으로 다시 해 주세요.');
      const file = new File([blob], `드론경로-${course.name}.jpg`, { type: 'image/jpeg' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if ((err as Error).name === 'AbortError') return;
        }
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }, 'image/jpeg', 0.92);
  }

  return (
    <main>
      <header>
        <h1>펜션 드론샷 도우미</h1>
        <p>사진에 길을 그리면, AI 영상 도구에 넣을 이미지와 명령어를 만들어 드려요.</p>
      </header>

      <section>
        <h2>① 코스 고르기</h2>
        <div className="courses">
          {COURSES.map((c) => (
            <button key={c.id} type="button" className="course" aria-pressed={c.id === courseId} onClick={() => chooseCourse(c.id)}>
              <strong>{c.name}</strong>
              <span>{c.fits}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>② 사진 올리기</h2>
        <label className="upload">
          {image ? '다른 사진 고르기' : '펜션 사진 고르기'}
          <input type="file" accept="image/*" onChange={loadPhoto} />
        </label>
        {photoError && <p role="alert" className="error">{photoError}</p>}
        <p className="hint">사진은 이 앱에서 어디로도 보내지 않아요. AI 영상 도구에 올리면 그 도구의 정책을 따라요.</p>
      </section>

      <section>
        <h2>③ 선 긋기</h2>
        <p>{course.howTo}</p>
        {image ? (
          <>
            <DrawCanvas
              image={image} taper={course.taper} stroke={stroke} arrows={shownArrows} mode={mode}
              onStroke={setStroke} onArrow={(a) => setArrows((all) => [...all, a].slice(-3))} canvasRef={canvasRef}
            />
            <div className="row">
              <button type="button" onClick={clearLines}>지우기</button>
              {course.arrows && (
                <button type="button" aria-pressed={mode === 'arrow'} onClick={() => setMode(mode === 'arrow' ? 'path' : 'arrow')}>
                  {mode === 'arrow' ? '빨간 선 긋기로 돌아가기' : `카메라 방향 화살표 (${shownArrows.length}/3)`}
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="empty">사진을 올리면 여기에 선을 그을 수 있어요.</p>
        )}
      </section>

      <section>
        <h2>④ 내용 채우기</h2>
        <label>
          마지막에 보여줄 풍경 (선택)
          <input type="text" value={ending} onChange={(e) => setEnding(e.target.value)} placeholder="예: 바다와 해안선" />
        </label>
        <label>
          꼭 그대로여야 하는 것 (선택)
          <input type="text" value={keep} onChange={(e) => setKeep(e.target.value)} placeholder="예: 흰 벽 객실 2동, 나무 데크" />
        </label>
        <div className="row" role="group" aria-label="화면 비율">
          {(['9:16', '16:9'] as const).map((r) => (
            <button key={r} type="button" aria-pressed={ratio === r} onClick={() => setRatio(r)}>
              {r === '9:16' ? '세로 9:16' : '가로 16:9'}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>⑤ 가져가기</h2>
        <button type="button" className="primary" disabled={!image || !hasStroke} onClick={saveImage}>이미지 저장</button>
        {!image ? <p className="hint">먼저 사진을 올려 주세요.</p> : !hasStroke && <p className="hint">먼저 사진에 빨간 선을 그어 주세요.</p>}
        {saveError && <p role="alert" className="error">{saveError}</p>}
        <pre data-testid="prompt">{prompt}</pre>
        <CopyButton text={prompt} label="명령어 복사" />
      </section>

      <section>
        <h2>⑥ 안내</h2>
        <h3>사용 순서</h3>
        <ol>
          <li>이미지를 저장하고 명령어를 복사합니다.</li>
          <li>사진으로 영상을 만드는 AI 도구를 엽니다. (예: Google Flow)</li>
          <li>저장한 이미지를 첨부하고 명령어를 붙여넣어 영상을 만듭니다.</li>
        </ol>
        <h3>안 나올 때</h3>
        {FIXES.map((f) => (
          <div key={f.title}>
            <p>{f.title}: 아래 문장을 명령어 끝에 덧붙이세요.</p>
            <pre>{f.text}</pre>
            <CopyButton text={f.text} label="문장 복사" />
          </div>
        ))}
        <p>선이 첫 1초쯤에만 보이거나 장면이 겹치면, 그 부분만 잘라내세요.</p>
        <h3>홍보에 쓰기 전에</h3>
        <p>사진에 없는 실내, 건물 뒤쪽, 풍경은 AI가 지어냅니다. 실제 펜션과 다른 장면은 쓰지 마세요.</p>
        <pre>{AI_LABEL}</pre>
        <CopyButton text={AI_LABEL} label="AI 표기 문구 복사" />
      </section>
    </main>
  );
}
