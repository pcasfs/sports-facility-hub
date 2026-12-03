"""공공시설개방정보 엑셀 → 시설 테이블 값 변환 규칙.

각 함수는 원본 셀 값 하나(또는 몇 개)를 받아 DB 컬럼 값으로 바꾼다.
변환할 수 없는 값은 None(또는 빈 집합)을 돌려주고, 호출하는 쪽에서 개수를 집계한다.
"""

from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

# ---------------------------------------------------------------------------
# 운동시설 판별과 종목
# ---------------------------------------------------------------------------

# 원본 '시설' 컬럼('+'로 나뉜 유형) → 종목. None이면 운동시설이지만 종목을 특정할 수 없는 유형.
FACILITY_TYPE_SPORT: dict[str, str | None] = {
    "축구장": "축구",
    "풋살장": "풋살",
    "농구장": "농구",
    "배구장": "배구",
    "야구장": "야구",
    "배드민턴장": "배드민턴",
    "테니스장": "테니스",
    "소프트테니스장": "테니스",
    "탁구장": "탁구",
    "수영장": "수영",
    "볼링장": "볼링",
    "골프장": "골프",
    "파크골프장": "파크골프",
    "그라운드골프장": "그라운드골프",
    "인공암벽장": "클라이밍",
    "족구장": "족구",
    "게이트볼장": "게이트볼",
    "육상트랙": "육상",
    "헬스장": "헬스",
    "인라인스케이트장": "인라인스케이트",
    "당구장": "당구",
    "론볼경기장": "론볼",
    "국궁장": "국궁",
    "스쿼시장": "스쿼시",
    "씨름장": "씨름",
    "생활체조장": "체조",
    "생활체조실": "체조",
    "체육관": None,
    "다목적경기장": None,
    "운동장": None,
}

# 시설명에 들어 있으면 해당 종목으로 본다. 위에서부터 검사하며, 앞 패턴이 우선한다.
NAME_SPORT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(p), s)
    for p, s in [
        (r"파크\s*골프", "파크골프"),
        (r"그라운드\s*골프", "그라운드골프"),
        (r"(?<!파크)(?<!파크 )(?<!그라운드)(?<!그라운드 )골프", "골프"),
        (r"풋살", "풋살"),
        (r"축구", "축구"),
        (r"족구", "족구"),
        (r"농구", "농구"),
        (r"배구", "배구"),
        (r"야구|소프트볼", "야구"),
        (r"배드\s*[민맨]턴", "배드민턴"),
        (r"소프트\s*테니스|테니스|정구장", "테니스"),  # '금정구' 제외
        (r"탁구", "탁구"),
        (r"수영(?!구)|아쿠아", "수영"),  # 부산 '수영구' 제외
        (r"볼링", "볼링"),
        (r"클라이밍|암벽", "클라이밍"),
        (r"게이트\s*볼", "게이트볼"),
        (r"헬스(?!케어)|체력\s*단련|피트니스|휘트니스", "헬스"),
        (r"인라인|롤러", "인라인스케이트"),
        (r"빙상|아이스\s*링크", "빙상"),
        (r"육상", "육상"),
        (r"국궁|궁도", "국궁"),
        (r"양궁", "양궁"),
        (r"스쿼시", "스쿼시"),
        (r"씨름", "씨름"),
        (r"(?<![분상])당구", "당구"),  # '분당구', '상당구' 제외
        (r"론\s*볼", "론볼"),
        (r"피클\s*볼", "피클볼"),
        (r"벨로드롬|(?<!업)사이클|BMX", "사이클"),  # '업사이클' 제외
    ]
]

# '기타' 유형이어도 시설명에 이 단어가 있으면 운동시설로 본다.
GENERIC_SPORT_NAME = re.compile(
    r"체육관|체육센터|스포츠센터|스포츠타운|스포츠파크|운동장|경기장|구장|체육공원|생활체육|체육시설|스타디움|다목적체육"
)
# '기타' 유형인데 시설명에 이 단어가 있으면 운동공간이 아닌 부속 공간으로 보고 제외한다.
NON_SPORT_NAME = re.compile(
    r"주차|회의|강의|세미나|사무실|숙소|숙박|식당|매점|전시|공연|강당|교육장|대기실|라운지|캠핑|동아리|휴게|샤워|탈의|관람석|기자실|방송실|영화|광장"
    r"|놀이방|폐쇄|미운영|커뮤니티센터"
)

# 신설 종목. Exercise_list에 없으면 추가한다(기존 12개 종목은 커뮤니티 시드에 있음).
ALL_SPORTS = sorted(
    {s for s in FACILITY_TYPE_SPORT.values() if s} | {s for _, s in NAME_SPORT_PATTERNS}
)


def classify_sports(facility_types: str, name: str) -> tuple[bool, set[str]]:
    """(운동시설 여부, 종목 집합)을 돌려준다."""
    tokens = {t.strip() for t in (facility_types or "").split("+") if t.strip()}
    sports_from_type = {FACILITY_TYPE_SPORT[t] for t in tokens if t in FACILITY_TYPE_SPORT}
    sports_from_name = {s for p, s in NAME_SPORT_PATTERNS if p.search(name)}

    if sports_from_type:  # 원본 유형에 운동시설이 하나라도 있음
        return True, {s for s in sports_from_type if s} | sports_from_name
    # 유형이 다목적실·강의실 등이어도 시설명 마지막 단어가 종목 공간이면 운동시설
    # 예) '대명3동 행정복지센터 탁구장'[강의실] 포함, '축구센터 회의실(다목적홀)'[회의실] 제외
    words = re.sub(r"\([^)]*\)", "", name).split()
    last = words[-1] if words else ""
    if any(p.search(last) for p, _ in NAME_SPORT_PATTERNS) and not NON_SPORT_NAME.search(last):
        return True, sports_from_name
    if tokens <= {"기타"} and not NON_SPORT_NAME.search(name):
        if sports_from_name or GENERIC_SPORT_NAME.search(name):
            return True, sports_from_name
    return False, set()


# ---------------------------------------------------------------------------
# 신청 방법
# ---------------------------------------------------------------------------

APPLY_METHOD_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(p, re.IGNORECASE), m)
    for p, m in [
        (r"인터넷|온라인|홈페이지|예약\s*시스템|통합\s*예약|공유누리|모바일|웹|누리집", "인터넷"),
        (r"방문|현장|신청서|발권기|kiosk|키오스크|창구", "방문"),
        (r"전화|유선", "전화"),
        (r"팩스|FAX", "팩스"),
        (r"메일", "이메일"),
        (r"우편", "우편"),
        (r"공문|문서|서면", "공문"),
        (r"상시\s*개방|자율|자유\s*이용|무료\s*개방|예약\s*없이|일일\s*입장|일일\s*이용", "자유이용"),
    ]
]


def parse_apply_methods(raw: str | None) -> tuple[set[str], list[str]]:
    """'방문+전화+FAX' → {'방문', '전화', '팩스'}. 두 번째 값은 분류 못한 토큰."""
    if not raw:
        return set(), []
    methods: set[str] = set()
    unknown: list[str] = []
    for token in re.split(r"[+,/·]|\s및\s", raw):
        token = token.strip()
        if not token:
            continue
        found = {m for p, m in APPLY_METHOD_PATTERNS if p.search(token)}
        if found:
            methods |= found
        else:
            unknown.append(token)
    return methods, unknown


# ---------------------------------------------------------------------------
# 휴관일
# ---------------------------------------------------------------------------

DAY_NUMBER = {"월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6, "일": 7}
HOLIDAY = 8
OPEN_ALL_YEAR = re.compile(r"^(연중\s*무휴|무휴|없음|휴관\s*없음)$")
# 매주가 아닌 휴관(격주, n째 주, 시간대 휴관 등)을 나타내는 표현
NOT_WEEKLY = re.compile(r"째|번째|\d\s*주|주차|격주|홀수|짝수|마지막|매월|오전|오후|\d+:\d+|~")
GENERAL_HOLIDAY = re.compile(r"공휴일|법정\s*휴일|법적\s*공휴일|국경일")


def parse_closed_days(raw: str | None) -> tuple[set[int], bool]:
    """휴관일 문장 → 요일 번호 집합(1=월 ~ 7=일, 8=공휴일).

    두 번째 값은 원문 일부를 버렸는지 여부(격주·명절·기간 휴관 등은 요일로 표현할 수 없다).
    """
    if not raw:
        return set(), False
    text = raw.strip()
    if OPEN_ALL_YEAR.match(text):
        return set(), False

    # 괄호 안이 '둘째 주', '06:00~09:00'처럼 매주가 아님을 뜻하면 그 토큰 전체를 버리고,
    # '(월요일이 공휴일인 경우 그 다음날)' 같은 부연 설명이면 괄호만 지운다.
    def strip_paren(m: re.Match[str]) -> str:
        return "§" if NOT_WEEKLY.search(m.group(1)) else ""

    text = re.sub(r"\(([^)]*)\)?", strip_paren, text)

    days: set[int] = set()
    dropped = False
    for token in re.split(r"[+,/]|및", text):
        token = token.strip()
        if not token:
            continue
        if "§" in token or NOT_WEEKLY.search(token):
            dropped = True
            continue
        compact = re.sub(r"\s+|매주|휴무|휴관|휴장|요일|정기", "", token)
        if compact in DAY_NUMBER:
            days.add(DAY_NUMBER[compact])
        elif compact in ("주말", "토일"):
            days |= {6, 7}
        elif compact == "평일":
            days |= {1, 2, 3, 4, 5}
        elif GENERAL_HOLIDAY.search(compact) and not re.search(r"대체|임시|선거", compact):
            days.add(HOLIDAY)
        else:
            dropped = True  # 1월1일, 설·추석 연휴, 근로자의날, 동절기, 공사중 등
    return days, dropped


# ---------------------------------------------------------------------------
# 시간·요금·숫자
# ---------------------------------------------------------------------------


def parse_time(raw: str | None, *, is_end: bool = False) -> str | None:
    """'09:00' → '09:00:00'. 종료시각 '00:00'은 자정이므로 '24:00:00'."""
    if not raw:
        return None
    m = re.fullmatch(r"\s*(\d{1,2}):(\d{2})\s*", str(raw))
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2))
    if is_end and h == 0 and mi == 0:
        h = 24
    if not (0 <= h <= 24 and 0 <= mi < 60) or (h == 24 and mi):
        return None
    return f"{h:02d}:{mi:02d}:00"


def hours_to_minutes(raw: str | None) -> int | None:
    """사용기준시간 '2' / '1.5' (시간) → 120 / 90 (분). 0이나 빈 값은 NULL."""
    if raw in (None, ""):
        return None
    try:
        minutes = round(float(raw) * 60)
    except ValueError:
        return None
    return minutes if 0 < minutes <= 65535 else None


def duration_to_minutes(raw: str | None) -> int | None:
    """초과사용단위시간 '1시간' / '30분' / '1시간 30분' → 분. 0이나 빈 값은 NULL."""
    if not raw:
        return None
    h = re.search(r"(\d+(?:\.\d+)?)\s*시간", raw)
    m = re.search(r"(\d+)\s*분", raw)
    if not h and not m:
        return None
    minutes = round(float(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)
    return minutes if 0 < minutes <= 65535 else None


def to_decimal(raw: object, places: int = 2) -> Decimal | None:
    if raw in (None, ""):
        return None
    try:
        value = Decimal(str(raw).replace(",", "").strip())
    except InvalidOperation:
        return None
    return value.quantize(Decimal(1).scaleb(-places)) if value > 0 else None


def to_uint(raw: object) -> int | None:
    if raw in (None, ""):
        return None
    try:
        value = int(float(str(raw).replace(",", "")))
    except ValueError:
        return None
    return value if value > 0 else None


def fee_values(paid_flag: object, min_fee: object, max_fee: object) -> tuple[bool, int | None, int | None]:
    """ERD 규칙: 무료면 (False, 0, NULL), 유료면 원본 값(없으면 NULL = 요금 미공개).

    유료인데 최저·최고요금이 모두 0이면 실제 요금이 아니라 미입력으로 보고 NULL로 둔다.
    """
    is_paid = str(paid_flag).strip().upper() in {"Y", "1", "1.0", "TRUE"}
    if not is_paid:
        return False, 0, None
    lo = int(min_fee) if min_fee not in (None, "") else None
    hi = int(max_fee) if max_fee not in (None, "") else None
    if lo == 0 and hi == 0:
        return True, None, None
    return True, lo, hi


# ---------------------------------------------------------------------------
# 문자열
# ---------------------------------------------------------------------------

RESERVATION_URL = re.compile(
    r"yeyak|reserv|resv|rental|booking|eshare|share\.gg|daegwan|rent\b|/res\.|//res\.", re.IGNORECASE
)


def clean_text(raw: object, max_len: int | None = None) -> str | None:
    if raw in (None, ""):
        return None
    text = re.sub(r"\s+", " ", str(raw)).strip()
    if not text:
        return None
    return text[:max_len] if max_len else text


def clean_url(raw: object) -> str | None:
    """앞뒤 공백 제거, 스킴이 없으면 http:// 를 붙인다. 500자를 넘거나 URL이 아니면 NULL."""
    text = clean_text(raw)
    if not text or " " in text or "." not in text:
        return None
    if not re.match(r"https?://", text, re.IGNORECASE):
        text = "http://" + text.lstrip("/")
    return text if len(text) <= 500 else None


def clean_amenities(raw: object) -> str | None:
    """'책상+의자+화이트보드' → '책상, 의자, 화이트보드'. '없음'은 NULL."""
    text = clean_text(raw)
    if not text or text in ("없음", "-", "해당없음", "해당 없음"):
        return None
    items = [item.strip() for item in re.split(r"\+", text) if item.strip()]
    return ", ".join(items)[:300] or None


def reservation_url(homepage: str | None) -> str | None:
    """홈페이지 주소가 예약 사이트로 보이면 예약 URL로도 쓴다."""
    return homepage if homepage and RESERVATION_URL.search(homepage) else None
