import { useEffect, useRef, useState } from 'react';
import { kakaoMapKey } from '../config/map';
import { embedMapUrl } from '../utils/facility';
import { loadKakaoMaps } from '../utils/kakao-maps';

interface Props {
  name: string;
  latitude: number;
  longitude: number;
}

// 카카오맵 키가 있으면 카카오맵, 없거나 불러오기에 실패하면 OpenStreetMap을 보여준다.
export function FacilityMap({ name, latitude, longitude }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [kakaoFailed, setKakaoFailed] = useState(false);
  const useKakao = kakaoMapKey !== '' && !kakaoFailed;

  useEffect(() => {
    if (!useKakao) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    loadKakaoMaps(kakaoMapKey)
      .then((maps) => {
        if (cancelled) return;
        const position = new maps.LatLng(latitude, longitude);
        const map = new maps.Map(container, { center: position, level: 3 });
        new maps.Marker({ map, position, title: name });
        map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
      })
      .catch(() => {
        if (!cancelled) setKakaoFailed(true);
      });

    return () => {
      cancelled = true;
      container.innerHTML = '';
    };
  }, [useKakao, name, latitude, longitude]);

  if (useKakao) {
    return <div ref={containerRef} className="facility-map" role="img" aria-label={`${name} 위치 지도`} />;
  }

  return (
    <iframe
      className="facility-map"
      src={embedMapUrl({ latitude, longitude }) ?? undefined}
      title={`${name} 위치 지도`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  );
}
