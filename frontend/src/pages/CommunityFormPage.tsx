import { type FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import type { CommunityDetail, Exercise } from '../api/types';
import { ErrorText, Loading } from '../components/Status';
import { RegionSelect } from '../components/RegionSelect';
import { useFetch } from '../hooks/useFetch';

// communityId가 있으면 수정, 없으면 새로 만들기
export function CommunityFormPage() {
  const { communityId } = useParams();
  const community = useFetch<CommunityDetail>(communityId ? `/communities/${communityId}` : null);

  if (!communityId) return <CommunityForm />;
  if (community.loading) return <Loading />;
  if (community.error || !community.data) return <ErrorText message={community.error ?? '커뮤니티를 찾을 수 없습니다.'} />;
  if (!community.data.isOwner) return <ErrorText message="방장만 커뮤니티를 수정할 수 있습니다." />;
  return <CommunityForm initial={community.data} />;
}

function CommunityForm({ initial }: { initial?: CommunityDetail }) {
  const navigate = useNavigate();
  const exercises = useFetch<Exercise[]>('/exercises');
  const [communityName, setCommunityName] = useState(initial?.communityName ?? '');
  const [exerciseId, setExerciseId] = useState(initial ? String(initial.exerciseId) : '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [sigunguCode, setSigunguCode] = useState<number | null>(initial?.sigunguCode ?? null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    if (sigunguCode === null) { setError('활동 지역을 선택해 주세요.'); return; }
    const body = { communityName, exerciseId: Number(exerciseId), description, sigunguCode };
    try {
      if (initial) {
        await api(`/communities/${initial.communityId}`, { method: 'PATCH', body });
        navigate(`/communities/${initial.communityId}`);
      } else {
        const created = await api<{ communityId: number }>('/communities', { method: 'POST', body });
        navigate(`/communities/${created.communityId}`);
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  }

  return (
    <section className="card narrow">
      <h1>{initial ? '커뮤니티 수정' : '커뮤니티 만들기'}</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label>
          커뮤니티 이름 <span className="hint">20자 이하, 다른 커뮤니티와 겹칠 수 없음</span>
          <input value={communityName} onChange={(event) => setCommunityName(event.target.value)} maxLength={20} required />
        </label>
        <label>
          운동 종목
          <select value={exerciseId} onChange={(event) => setExerciseId(event.target.value)} required>
            <option value="">종목 선택</option>
            {exercises.data?.map((exercise) => (
              <option key={exercise.exerciseId} value={exercise.exerciseId}>
                {exercise.exerciseName}
              </option>
            ))}
          </select>
        </label>
        <label>
          소개글 <span className="hint">선택, 500자 이하</span>
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={5} />
        </label>
        <div className="field">
          <span>활동 지역 <span className="hint">시도와 시군구 선택</span></span>
          <RegionSelect initialSidoCode={initial?.sidoCode ?? null} sigunguCode={sigunguCode} onChange={setSigunguCode} />
        </div>
        <ErrorText message={error} />
        <button type="submit" className="primary" disabled={submitting}>
          {initial ? '저장' : '만들기'}
        </button>
      </form>
    </section>
  );
}
