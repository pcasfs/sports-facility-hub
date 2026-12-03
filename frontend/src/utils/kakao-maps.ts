// 카카오맵 SDK를 한 번만 불러온다. 이 화면에서 쓰는 기능만 타입으로 적었다.

export interface KakaoLatLng {
  readonly __brand: 'KakaoLatLng';
}

export interface KakaoMap {
  addControl(control: unknown, position: number): void;
}

export interface KakaoMaps {
  load(callback: () => void): void;
  LatLng: new (lat: number, lng: number) => KakaoLatLng;
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap;
  Marker: new (options: { map: KakaoMap; position: KakaoLatLng; title?: string }) => unknown;
  ZoomControl: new () => unknown;
  ControlPosition: { RIGHT: number };
}

declare global {
  interface Window {
    kakao?: { maps?: KakaoMaps };
  }
}

let sdkPromise: Promise<KakaoMaps> | null = null;

// 키가 틀렸거나 도메인이 등록되지 않았으면 실패한다. 실패 결과도 저장해 같은 요청을 반복하지 않는다.
export function loadKakaoMaps(appKey: string): Promise<KakaoMaps> {
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&autoload=false`;
    script.async = true;
    script.onload = () => {
      const maps = window.kakao?.maps;
      if (!maps) {
        reject(new Error('카카오맵 SDK를 초기화하지 못했습니다.'));
        return;
      }
      maps.load(() => resolve(maps));
    };
    script.onerror = () => reject(new Error('카카오맵 SDK를 불러오지 못했습니다.'));
    document.head.appendChild(script);
  });
  return sdkPromise;
}
