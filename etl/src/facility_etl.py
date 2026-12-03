"""공공시설개방정보 엑셀 → 운동시설 테이블 적재용 SQL.

실행 (프로젝트 루트):
    ./etl/.venv/Scripts/python.exe etl/src/facility_etl.py

입력
    data/raw/공공시설개방정보_시설설비정리.xlsx          공공시설 개방정보(시설·설비 정리본)
    data/raw/HangJeongDong_ver20261001.geojson          행정동 경계 (시군구 코드표, 좌표 판정용)
출력 (data/processed/)
    facility_seed.sql      sido·sigungu·Exercise_list 보강 + 시설 7개 테이블 INSERT
    facility_clean.csv     정제 결과 한 줄 요약 (검토용, 엑셀에서 열림)
    facility_etl_report.md 단계별 건수와 버린 값 집계
"""

from __future__ import annotations

import argparse
import collections
import csv
import re
import sys
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from pathlib import Path

import openpyxl

from facility_rules import (
    ALL_SPORTS,
    classify_sports,
    clean_amenities,
    clean_text,
    clean_url,
    duration_to_minutes,
    fee_values,
    hours_to_minutes,
    parse_apply_methods,
    parse_closed_days,
    parse_time,
    reservation_url,
    to_decimal,
    to_uint,
)
from regions import SIDO_ALIASES, RegionIndex

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_XLSX = ROOT / "data/raw/공공시설개방정보_시설설비정리.xlsx"
DEFAULT_GEOJSON = ROOT / "data/raw/HangJeongDong_ver20261001.geojson"
OUT_DIR = ROOT / "data/processed"

# 원본 컬럼명 → 내부 키
COLUMNS = {
    "개방시설명": "name",
    "개방장소명": "place",
    "개방시설유형구분": "type_raw",
    "휴관일": "closed",
    "평일운영시작시각": "wd_start",
    "평일운영종료시각": "wd_end",
    "주말운영시작시각": "we_start",
    "주말운영종료시각": "we_end",
    "유료사용여부": "paid",
    "사용기준시간": "base_hours",
    "사용기준시간(분)": "base_minutes",
    "최저요금": "min_fee",
    "최고요금": "max_fee",
    "초과사용단위시간": "ot_unit",
    "초과사용단위시간(분)": "ot_unit_minutes",
    "초과최저요금": "ot_min_fee",
    "수용가능인원수": "capacity",
    "면적": "area",
    "부대시설정보": "amenities",
    "신청방법구분": "apply",
    "시설사진정보": "image",
    "소재지도로명주소": "road_addr",
    "소재지지번주소": "jibun_addr",
    "사용안내전화번호": "phone",
    "홈페이지주소": "homepage",
    "위도": "lat",
    "경도": "lng",
    "데이터기준일자": "base_date",
    "시설": "types",
}


@dataclass
class Facility:
    src_row: int
    name: str
    phone: str | None
    image_url: str | None
    area: Decimal | None
    capacity: int | None
    homepage_url: str | None
    reservation_url: str | None
    amenities: str | None
    closed_day_note: str | None
    sports: set[str]
    apply_methods: set[str]
    is_paid: bool
    base_usage_min: int | None
    min_fee: int | None
    max_fee: int | None
    overtime_unit_min: int | None
    overtime_fee: int | None
    road_address: str
    latitude: Decimal | None
    longitude: Decimal | None
    sigungu_code: int
    hours: tuple[str | None, str | None, str | None, str | None]
    closed_days: set[int]
    types: str
    base_date: str
    facility_id: int = 0


@dataclass
class Report:
    counts: dict[str, int] = field(default_factory=collections.Counter)
    samples: dict[str, list[str]] = field(default_factory=lambda: collections.defaultdict(list))

    def add(self, key: str, sample: str | None = None, n: int = 1) -> None:
        self.counts[key] += n
        if sample is not None and len(self.samples[key]) < 15:
            self.samples[key].append(sample)


# ---------------------------------------------------------------------------
# Extract
# ---------------------------------------------------------------------------


def read_rows(path: Path) -> list[dict]:
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
    it = ws.iter_rows(values_only=True)
    header = next(it)
    missing = set(COLUMNS) - set(header)
    for alternatives in (
        {"사용기준시간", "사용기준시간(분)"},
        {"초과사용단위시간", "초과사용단위시간(분)"},
    ):
        if alternatives.intersection(header):
            missing.difference_update(alternatives)
    if missing:
        raise SystemExit(f"원본 엑셀에 필요한 컬럼이 없습니다: {sorted(missing)}")
    idx = {COLUMNS[h]: i for i, h in enumerate(header) if h in COLUMNS}
    rows = []
    for n, values in enumerate(it, start=2):  # 엑셀 행 번호(헤더=1)
        row = {k: values[i] for k, i in idx.items()}
        row["src_row"] = n
        rows.append(row)
    return rows


# ---------------------------------------------------------------------------
# Transform
# ---------------------------------------------------------------------------


def normalize_address(address: str | None, regions: RegionIndex, located: int | None) -> str | None:
    """옛 시도명·오타를 현재 이름으로 바꾸고, 폐지된 인천 중구·동구·서구는 좌표로 찾은 새 구로 바꾼다."""
    text = clean_text(address, 200)
    if not text:
        return None
    tokens = text.split(" ")
    tokens[0] = SIDO_ALIASES.get(tokens[0], tokens[0])
    if tokens[0] == "인천광역시" and len(tokens) > 1 and tokens[1] in ("중구", "동구", "서구") and located:
        name, sido_code = regions.sigungu[located]
        if sido_code == 28:
            tokens[1] = name
    return " ".join(tokens)[:200]


def resolve_sigungu(row: dict, regions: RegionIndex, report: Report) -> tuple[int | None, bool]:
    """(시군구 코드, 좌표 신뢰 여부). 주소 이름이 현재 코드표와 맞으면 주소를, 아니면 좌표를 쓴다."""
    located = regions.locate(row["lat"], row["lng"])
    by_name = None
    addr_sido = None
    for addr in (row["road_addr"], row["jibun_addr"]):
        if addr:
            sido, _, code = regions.parse_address(clean_text(addr) or "")
            addr_sido = addr_sido or sido
            if code:
                by_name = code
                break

    coords_ok = True
    if located and addr_sido:
        located_sido = regions.sido[regions.sigungu[located][1]]
        if located_sido != addr_sido:
            coords_ok = False  # 좌표가 다른 시도를 가리킴 → 좌표 오류
            report.add("좌표가 주소와 다른 시도를 가리켜 좌표를 비움", f"{row['name']} | {row['road_addr'] or row['jibun_addr']}")
            located = None

    if by_name and located and by_name != located:
        report.add(
            "주소의 시군구와 좌표의 시군구가 다름 (주소 기준 사용)",
            f"{row['name']} | 주소={regions.sigungu[by_name][0]} 좌표={regions.sigungu[located][0]}",
        )
    if by_name:
        report.add("시군구 판정: 주소 이름")
        return by_name, coords_ok
    if located:
        report.add("시군구 판정: 좌표 (주소에 시군구가 없거나 폐지된 구)", f"{row['name']} | {row['road_addr'] or row['jibun_addr']}")
        return located, coords_ok
    return None, coords_ok


def transform(rows: list[dict], regions: RegionIndex, report: Report) -> list[Facility]:
    report.add("1. 원본 행", n=len(rows))

    # 1) 운동시설만
    sports_rows = []
    for row in rows:
        name = clean_text(row["name"], 100) or ""
        # '종합스포츠타운체육관'처럼 장소명과 유형을 붙여 쓴 이름 → '종합스포츠타운 체육관', 유형이 '기타'면 장소명만
        place, type_raw = clean_text(row["place"]) or "", clean_text(row["type_raw"]) or ""
        if place and type_raw and name == place + type_raw:
            name = place if type_raw == "기타" else f"{place} {type_raw}"
            report.add("장소명+유형을 붙여 쓴 시설명 띄어쓰기", name)
        is_sport, sports = classify_sports(row["types"], name)
        if not is_sport:
            continue
        row["name"] = name
        row["sports"] = sports
        sports_rows.append(row)
    report.add("2. 운동시설 행", n=len(sports_rows))

    # 2) 주소 정규화 + 시군구 판정
    located_rows = []
    for row in sports_rows:
        code, coords_ok = resolve_sigungu(row, regions, report)
        if code is None:
            report.add("제외: 시군구를 판정할 수 없음", f"{row['name']} | {row['road_addr']} | {row['jibun_addr']}")
            continue
        located = regions.locate(row["lat"], row["lng"])
        original = clean_text(row["road_addr"], 200) or clean_text(row["jibun_addr"], 200)
        address = normalize_address(original, regions, located)
        if original != address:
            report.add("주소의 옛 행정구역명을 현재 이름으로 바꿈", f"{original} → {address}")
        if not clean_text(row["road_addr"]):
            report.add("도로명주소가 없어 지번주소 사용")
        row["address"] = address
        row["sigungu_code"] = code
        row["coords_ok"] = coords_ok
        located_rows.append(row)

    # 3) 옛 버전 제거: 이름·주소·유형이 같으면 데이터기준일자가 최신인 행만 남긴다.
    groups: dict[tuple, list[dict]] = collections.defaultdict(list)
    for row in located_rows:
        key = (re.sub(r"\s+", "", row["name"]), re.sub(r"\s+", "", row["address"]), row["types"])
        groups[key].append(row)
    latest_rows = []
    for key, group in groups.items():
        newest = max(str(r["base_date"]) for r in group)
        for r in group:
            if str(r["base_date"]) == newest:
                latest_rows.append(r)
            else:
                report.add("제외: 같은 시설의 옛 기준일자 데이터", f"{r['name']} | {r['base_date']} < {newest}")
    latest_rows.sort(key=lambda r: r["src_row"])

    # 4) 같은 이름·주소인 다른 시설(예: 'OO운동시설' 축구장/풋살장)은 이름 뒤에 유형을 붙여 구분
    by_name_addr: dict[tuple, list[dict]] = collections.defaultdict(list)
    for row in latest_rows:
        by_name_addr[(re.sub(r"\s+", "", row["name"]), re.sub(r"\s+", "", row["address"]))].append(row)
    for group in by_name_addr.values():
        if len(group) < 2:
            continue
        for row in group:
            label = row["types"] if row["types"] != "기타" else None
            if label and label.replace("+", "") not in row["name"].replace(" ", ""):
                row["name"] = f"{row['name']} {label.replace('+', '·')}"[:100]
                report.add("이름이 같은 시설에 유형을 덧붙임", row["name"])
        seen = collections.Counter()
        for row in group:
            seen[row["name"]] += 1
            if seen[row["name"]] > 1:
                row["name"] = f"{row['name']} ({seen[row['name']]})"[:100]
                report.add("이름·주소·유형이 같은 시설에 번호를 붙임", row["name"])

    # 5) 컬럼 변환
    facilities = []
    for row in latest_rows:
        is_paid, min_fee, max_fee = fee_values(row["paid"], row["min_fee"], row["max_fee"])
        if is_paid and min_fee is None:
            report.add("유료인데 요금 미공개 (min_fee NULL)")
        ot_unit = (
            to_uint(row["ot_unit_minutes"])
            if row.get("ot_unit_minutes") not in (None, "")
            else duration_to_minutes(row.get("ot_unit"))
        )
        ot_fee = row["ot_min_fee"]
        if ot_fee in (None, "") or (int(ot_fee) == 0 and ot_unit is None) or not is_paid:
            ot_fee = None

        methods, unknown = parse_apply_methods(row["apply"])
        for u in unknown:
            report.add("신청방법: 분류하지 못한 표현 (버림)", u)

        closed, dropped = parse_closed_days(row["closed"])
        if dropped:
            report.add("휴관일: 요일로 표현할 수 없는 부분 버림 (격주·명절 등)", str(row["closed"]))

        hours = (
            parse_time(row["wd_start"]),
            parse_time(row["wd_end"], is_end=True),
            parse_time(row["we_start"]),
            parse_time(row["we_end"], is_end=True),
        )
        if row["wd_end"] == "00:00" or row["we_end"] == "00:00":
            report.add("운영시간: 종료 00:00을 자정 24:00으로 변환")

        homepage = clean_url(row["homepage"])
        phone = clean_text(row["phone"], 20)
        if not phone:
            report.add("전화번호 없음 (phone NULL)")
        coords_ok = row["coords_ok"]
        facilities.append(
            Facility(
                src_row=row["src_row"],
                name=row["name"],
                phone=phone,
                image_url=clean_url(row["image"]),
                area=to_decimal(row["area"]),
                capacity=to_uint(row["capacity"]),
                homepage_url=homepage,
                reservation_url=reservation_url(homepage),
                amenities=clean_amenities(row["amenities"]),
                closed_day_note=clean_text(row["closed"], 100),
                sports=row["sports"],
                apply_methods=methods,
                is_paid=is_paid,
                base_usage_min=(
                    to_uint(row["base_minutes"])
                    if row.get("base_minutes") not in (None, "")
                    else hours_to_minutes(row.get("base_hours"))
                ),
                min_fee=min_fee,
                max_fee=max_fee,
                overtime_unit_min=ot_unit,
                overtime_fee=int(ot_fee) if ot_fee is not None else None,
                road_address=row["address"],
                latitude=Decimal(str(row["lat"])).quantize(Decimal("0.0000001")) if coords_ok and row["lat"] else None,
                longitude=Decimal(str(row["lng"])).quantize(Decimal("0.0000001")) if coords_ok and row["lng"] else None,
                sigungu_code=row["sigungu_code"],
                hours=hours,
                closed_days=closed,
                types=row["types"],
                base_date=str(row["base_date"]),
            )
        )

    # 지역 → 이름 순으로 facility_id 부여 (재실행해도 같은 번호)
    facilities.sort(key=lambda f: (f.sigungu_code, f.name, f.src_row))
    for i, f in enumerate(facilities, start=1):
        f.facility_id = i
    report.add("3. 적재 시설", n=len(facilities))
    return facilities


# ---------------------------------------------------------------------------
# Load (SQL 파일 생성)
# ---------------------------------------------------------------------------


def sql_value(v: object) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (int, Decimal)):
        return str(v)
    text = str(v).replace("\\", "\\\\").replace("'", "''")
    return f"'{text}'"


def insert_rows(table: str, columns: list[str], rows: list[tuple], batch: int = 500) -> list[str]:
    out = []
    for i in range(0, len(rows), batch):
        chunk = rows[i : i + batch]
        values = ",\n    ".join("(" + ", ".join(sql_value(v) for v in r) + ")" for r in chunk)
        out.append(f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n    {values};")
    return out


def build_sql(facilities: list[Facility], regions: RegionIndex, source: str) -> str:
    sido_rows = sorted(regions.sido.items())
    sgg_rows = sorted((code, name, sido) for code, (name, sido) in regions.sigungu.items())
    official_codes = ", ".join(str(c) for c, _, _ in sgg_rows)
    used_sports = sorted({s for f in facilities for s in f.sports})

    parts = [
        "-- 운동시설 데이터 (자동 생성 파일, 직접 수정하지 마세요)",
        f"-- 생성: etl/src/facility_etl.py, {date.today().isoformat()}",
        f"-- 원본: {source}",
        "-- 선행: community_draft.sql, facility_draft.sql",
        "-- 다시 실행하면 시설 7개 테이블을 비우고 새로 채웁니다. 회원·커뮤니티 데이터는 건드리지 않습니다.",
        "",
        "SET NAMES utf8mb4;",
        "START TRANSACTION;",
        "",
        "-- 시설 데이터 비우기 (하위 테이블은 ON DELETE CASCADE)",
        "DELETE FROM Facility;",
        "",
        "-- 시도 (2026-10-01 행정구역 기준)",
        "INSERT INTO sido (sido_code, sido_name) VALUES\n    "
        + ",\n    ".join(f"({c}, {sql_value(n)})" for c, n in sido_rows)
        + "\nAS new ON DUPLICATE KEY UPDATE sido_name = new.sido_name;",
        "",
        "-- 시군구 (2026-10-01 행정구역 기준)",
        "INSERT INTO sigungu (sigungu_code, sigungu_name, sido_code) VALUES\n    "
        + ",\n    ".join(f"({c}, {sql_value(n)}, {s})" for c, n, s in sgg_rows)
        + "\nAS new ON DUPLICATE KEY UPDATE sigungu_name = new.sigungu_name, sido_code = new.sido_code;",
        "",
        "-- 현행 코드표에 없는 시군구(테스트 시드의 옛 코드 등) 중 회원이 쓰지 않는 것 삭제",
        f"DELETE FROM sigungu WHERE sigungu_code NOT IN ({official_codes})\n"
        "    AND sigungu_code NOT IN (SELECT sigungu_code FROM Member WHERE sigungu_code IS NOT NULL);",
        "DELETE FROM sido WHERE sido_code NOT IN (SELECT DISTINCT sido_code FROM sigungu)\n"
        f"    AND sido_code NOT IN ({', '.join(str(c) for c, _ in sido_rows)});",
        "",
        "-- 운동 종목 (없는 것만 추가)",
        "INSERT IGNORE INTO Exercise_list (exercise_name) VALUES\n    "
        + ",\n    ".join(f"({sql_value(s)})" for s in ALL_SPORTS)
        + ";",
        "",
        "-- 시설",
    ]
    parts += insert_rows(
        "Facility",
        ["facility_id", "facility_name", "phone", "image_url", "area", "capacity", "homepage_url", "reservation_url", "amenities",
         "closed_day_note"],
        [
            (f.facility_id, f.name, f.phone, f.image_url, f.area, f.capacity, f.homepage_url, f.reservation_url, f.amenities,
             f.closed_day_note)
            for f in facilities
        ],
    )
    parts += ["", "-- 시설 종목 (종목 번호는 이름으로 찾음)"]
    for sport in used_sports:
        ids = [f.facility_id for f in facilities if sport in f.sports]
        id_list = ", ".join(str(i) for i in ids)
        parts.append(
            "INSERT INTO Facility_sport (exercise_id, facility_id)\n"
            f"SELECT e.exercise_id, f.facility_id FROM Exercise_list e JOIN Facility f\n"
            f"    ON f.facility_id IN ({id_list})\nWHERE e.exercise_name = {sql_value(sport)};"
        )
    parts += ["", "-- 신청 방법"]
    parts += insert_rows(
        "Facility_apply",
        ["facility_id", "apply_method"],
        [(f.facility_id, m) for f in facilities for m in sorted(f.apply_methods)],
    )
    parts += ["", "-- 사용요금 상세정보"]
    parts += insert_rows(
        "Fee_detail",
        ["facility_id", "base_usage_min", "is_paid", "min_fee", "max_fee", "overtime_unit_min", "overtime_fee"],
        [(f.facility_id, f.base_usage_min, f.is_paid, f.min_fee, f.max_fee, f.overtime_unit_min, f.overtime_fee) for f in facilities],
    )
    parts += ["", "-- 위치"]
    parts += insert_rows(
        "Location",
        ["facility_id", "road_address", "latitude", "longitude", "sigungu_code"],
        [(f.facility_id, f.road_address, f.latitude, f.longitude, f.sigungu_code) for f in facilities],
    )
    parts += ["", "-- 운영시간 (시간 정보가 하나라도 있는 시설만)"]
    parts += insert_rows(
        "Operating_hours",
        ["facility_id", "weekday_start_time", "weekday_end_time", "weekend_start_time", "weekend_end_time"],
        [(f.facility_id, *f.hours) for f in facilities if any(f.hours)],
    )
    parts += ["", "-- 쉬는날 (1=월 ~ 7=일, 8=공휴일)"]
    parts += insert_rows(
        "Closed_day",
        ["facility_id", "day_of_week"],
        [(f.facility_id, d) for f in facilities for d in sorted(f.closed_days)],
    )
    parts += ["", "COMMIT;", ""]
    return "\n".join(parts)


def write_csv(facilities: list[Facility], regions: RegionIndex, path: Path) -> None:
    day_names = {1: "월", 2: "화", 3: "수", 4: "목", 5: "금", 6: "토", 7: "일", 8: "공휴일"}
    with path.open("w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(
            ["facility_id", "원본행", "시설명", "시도", "시군구", "sigungu_code", "주소", "위도", "경도", "종목", "원본유형",
             "전화", "유료", "최저요금", "최고요금", "기준(분)", "초과단위(분)", "초과요금", "신청방법",
             "평일", "주말", "휴관", "휴관원문", "면적", "수용인원", "부대시설", "홈페이지", "예약URL", "사진URL", "기준일자"]
        )
        for f in facilities:
            name, sido_code = regions.sigungu[f.sigungu_code]
            h = f.hours
            w.writerow(
                [f.facility_id, f.src_row, f.name, regions.sido[sido_code], name, f.sigungu_code, f.road_address,
                 f.latitude, f.longitude, "+".join(sorted(f.sports)), f.types, f.phone, "Y" if f.is_paid else "N",
                 f.min_fee, f.max_fee, f.base_usage_min, f.overtime_unit_min, f.overtime_fee,
                 "+".join(sorted(f.apply_methods)), f"{h[0] or ''}~{h[1] or ''}", f"{h[2] or ''}~{h[3] or ''}",
                 "+".join(day_names[d] for d in sorted(f.closed_days)), f.closed_day_note, f.area, f.capacity, f.amenities, f.homepage_url,
                 f.reservation_url, f.image_url, f.base_date]
            )


def write_report(report: Report, facilities: list[Facility], regions: RegionIndex, path: Path) -> str:
    lines = ["# 운동시설 ETL 결과", "", f"생성일: {date.today().isoformat()}", "", "## 건수", ""]
    for k in sorted(report.counts):
        lines.append(f"- {k}: {report.counts[k]:,}")
    lines += ["", "## 테이블별 행 수", ""]
    lines.append(f"- Facility: {len(facilities):,}")
    lines.append(f"- Facility_sport: {sum(len(f.sports) for f in facilities):,} (종목 없는 시설 {sum(1 for f in facilities if not f.sports):,})")
    lines.append(f"- Facility_apply: {sum(len(f.apply_methods) for f in facilities):,}")
    lines.append(f"- Fee_detail: {len(facilities):,}")
    lines.append(f"- Location: {len(facilities):,}")
    lines.append(f"- Operating_hours: {sum(1 for f in facilities if any(f.hours)):,}")
    lines.append(f"- Closed_day: {sum(len(f.closed_days) for f in facilities):,}")
    lines.append(f"- 휴관일 원문(closed_day_note)이 있는 시설: {sum(1 for f in facilities if f.closed_day_note):,}")
    sport_count = collections.Counter(s for f in facilities for s in f.sports)
    lines += ["", "## 종목별 시설 수", ""] + [f"- {s}: {n:,}" for s, n in sport_count.most_common()]
    sido_count = collections.Counter(regions.sido[regions.sigungu[f.sigungu_code][1]] for f in facilities)
    lines += ["", "## 시도별 시설 수", ""] + [f"- {s}: {n:,}" for s, n in sido_count.most_common()]
    lines += ["", "## 예시", ""]
    for k in sorted(report.samples):
        lines.append(f"### {k}")
        lines += [f"- {s}" for s in report.samples[k]]
        lines.append("")
    text = "\n".join(lines)
    path.write_text(text, encoding="utf-8")
    return text


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--xlsx", type=Path, default=DEFAULT_XLSX)
    parser.add_argument("--regions", type=Path, default=DEFAULT_GEOJSON)
    parser.add_argument("--out", type=Path, default=OUT_DIR)
    args = parser.parse_args()

    for p in (args.xlsx, args.regions):
        if not p.exists():
            raise SystemExit(f"입력 파일이 없습니다: {p} (etl/README.md 참고)")
    args.out.mkdir(parents=True, exist_ok=True)

    report = Report()
    regions = RegionIndex.load(args.regions)
    rows = read_rows(args.xlsx)
    facilities = transform(rows, regions, report)

    (args.out / "facility_seed.sql").write_text(build_sql(facilities, regions, args.xlsx.name), encoding="utf-8")
    write_csv(facilities, regions, args.out / "facility_clean.csv")
    text = write_report(report, facilities, regions, args.out / "facility_etl_report.md")
    print(text.split("## 예시")[0])
    print(f"출력: {args.out}")


if __name__ == "__main__":
    main()
