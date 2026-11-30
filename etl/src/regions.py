"""시도·시군구 코드표와 좌표 → 시군구 판정.

행정동 경계 GeoJSON(vuski/admdongkor)에서 시도·시군구 코드와 이름을 뽑고,
시설 좌표가 어느 시군구 경계 안에 있는지 판정한다(point-in-polygon).
외부 패키지 없이 표준 라이브러리만 사용한다.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

# 옛 시도명·오타 → 현재 시도명
SIDO_ALIASES = {
    "서울특별서": "서울특별시",
    "서울": "서울특별시",
    "부산": "부산광역시",
    "대구": "대구광역시",
    "인천": "인천광역시",
    "대전": "대전광역시",
    "울산": "울산광역시",
    "세종": "세종특별자치시",
    "경기": "경기도",
    "광주광역시": "전남광주통합특별시",  # 2026-07-01 통합
    "전라남도": "전남광주통합특별시",  # 2026-07-01 통합
    "전라북도": "전북특별자치도",  # 2024-01-18 명칭 변경
    "강원도": "강원특별자치도",  # 2023-06-11 명칭 변경
    "제주도": "제주특별자치도",
}

# 개편으로 없어진 시군구. 이름만으로 새 구를 정할 수 없어 좌표로 판정한다.
# 예) 인천 중구 → 제물포구/영종구, 인천 동구 → 제물포구, 인천 서구 → 서해구/검단구 (2026-07-01)
ABOLISHED_SIGUNGU = {("인천광역시", "중구"), ("인천광역시", "동구"), ("인천광역시", "서구")}


def display_sigungu_name(raw: str) -> str:
    """'수원시장안구' → '수원시 장안구'. 일반구가 있는 시는 띄어 쓴다."""
    m = re.fullmatch(r"(.+?시)(.+구)", raw)
    return f"{m.group(1)} {m.group(2)}" if m else raw


@dataclass
class _Area:
    sigungu_code: int
    bbox: tuple[float, float, float, float]  # min_lng, min_lat, max_lng, max_lat
    polygons: list[list[list[tuple[float, float]]]]  # polygon -> rings -> points


@dataclass
class RegionIndex:
    sido: dict[int, str] = field(default_factory=dict)  # 12 -> '전남광주통합특별시'
    sigungu: dict[int, tuple[str, int]] = field(default_factory=dict)  # code -> (name, sido_code)
    _by_name: dict[tuple[str, str], int] = field(default_factory=dict)
    _areas: list[_Area] = field(default_factory=list)

    @classmethod
    def load(cls, geojson_path: Path) -> "RegionIndex":
        data = json.loads(geojson_path.read_text(encoding="utf-8"))
        index = cls()
        for feature in data["features"]:
            p = feature["properties"]
            sido_code, sgg_code = int(p["sido"]), int(p["sgg"])
            name = "세종특별자치시" if p["sido"] == "36" else display_sigungu_name(p["sggnm"])
            index.sido[sido_code] = p["sidonm"]
            index.sigungu[sgg_code] = (name, sido_code)
            index._by_name[(p["sidonm"], name.replace(" ", ""))] = sgg_code

            geom = feature["geometry"]
            polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
            rings = [[[(x, y) for x, y, *_ in ring] for ring in poly] for poly in polys]
            xs = [x for poly in rings for x, _ in poly[0]]
            ys = [y for poly in rings for _, y in poly[0]]
            index._areas.append(_Area(sgg_code, (min(xs), min(ys), max(xs), max(ys)), rings))
        return index

    # ---- 좌표로 판정 -------------------------------------------------
    def locate(self, lat: float | None, lng: float | None) -> int | None:
        if lat is None or lng is None:
            return None
        for area in self._areas:
            x0, y0, x1, y1 = area.bbox
            if not (x0 <= lng <= x1 and y0 <= lat <= y1):
                continue
            for rings in area.polygons:
                if _in_ring(lng, lat, rings[0]) and not any(_in_ring(lng, lat, h) for h in rings[1:]):
                    return area.sigungu_code
        return None

    # ---- 주소 문자열로 판정 -------------------------------------------
    def parse_address(self, address: str) -> tuple[str | None, str | None, int | None]:
        """주소 앞부분에서 (현재 시도명, 원래 시군구 표기, 시군구 코드)를 찾는다.

        시군구 코드는 이름이 현재 코드표와 정확히 맞을 때만 돌려준다.
        """
        tokens = address.split()
        if not tokens:
            return None, None, None
        sido = SIDO_ALIASES.get(tokens[0], tokens[0])
        if sido not in self.sido.values():
            return None, None, None
        if sido == "세종특별자치시":
            return sido, "세종특별자치시", self._by_name.get((sido, "세종특별자치시"))
        rest = tokens[1:]
        # '수원시 장안구'처럼 두 토큰짜리를 먼저 시도
        if len(rest) >= 2 and re.search(r"[시군]$", rest[0]) and rest[1].endswith("구"):
            code = self._by_name.get((sido, rest[0] + rest[1]))
            if code:
                return sido, f"{rest[0]} {rest[1]}", code
        if rest:
            name = rest[0]
            if (sido, name) in ABOLISHED_SIGUNGU:
                return sido, name, None
            return sido, name, self._by_name.get((sido, name))
        return sido, None, None


def _in_ring(x: float, y: float, ring: list[tuple[float, float]]) -> bool:
    """ray casting. 점이 다각형 내부면 True."""
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside
