import { useState } from 'react';
import type { Sido, Sigungu } from '../api/types';
import { useFetch } from '../hooks/useFetch';

interface Props {
  initialSidoCode: number | null;
  sigunguCode: number | null;
  onChange: (sigunguCode: number | null) => void;
}

// 시도를 고르면 그 시도의 시군구 목록을 불러온다. 거주지는 선택 입력이라 비워 둘 수 있다.
export function RegionSelect({ initialSidoCode, sigunguCode, onChange }: Props) {
  const [sidoCode, setSidoCode] = useState<number | null>(initialSidoCode);
  const sidoList = useFetch<Sido[]>('/regions/sido');
  const sigunguList = useFetch<Sigungu[]>(sidoCode === null ? null : `/regions/sido/${sidoCode}/sigungu`);

  return (
    <div className="inline-fields">
      <select
        aria-label="시도"
        value={sidoCode ?? ''}
        onChange={(event) => {
          setSidoCode(event.target.value ? Number(event.target.value) : null);
          onChange(null);
        }}
      >
        <option value="">시도 선택 안 함</option>
        {sidoList.data?.map((sido) => (
          <option key={sido.sidoCode} value={sido.sidoCode}>
            {sido.sidoName}
          </option>
        ))}
      </select>
      <select
        aria-label="시군구"
        value={sigunguCode ?? ''}
        disabled={sidoCode === null}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      >
        <option value="">시군구 선택</option>
        {sidoCode !== null &&
          sigunguList.data?.map((sigungu) => (
            <option key={sigungu.sigunguCode} value={sigungu.sigunguCode}>
              {sigungu.sigunguName}
            </option>
          ))}
      </select>
    </div>
  );
}
