# 시설 기능 개발 문서

공공시설 개방정보 엑셀에서 **운동시설만** 골라 정제하고 시설 테이블 7개에 넣었습니다. 시설 검색·상세 화면의 백엔드와 프론트엔드는 이 데이터를 기준으로 개발합니다.

- 스키마: [`database/facility_draft.sql`](../database/facility_draft.sql)
- 정제 코드: [`etl/src/facility_etl.py`](../etl/src/facility_etl.py), [`facility_rules.py`](../etl/src/facility_rules.py), [`regions.py`](../etl/src/regions.py)
- 적재용 SQL (커밋됨): `data/processed/facility_seed.sql`. ETL을 다시 실행하면 이 파일이 새로 만들어집니다.
- 검토용 파일 (Git 제외): `data/processed/facility_clean.csv`, `facility_etl_report.md`

## 데이터 현황

| 테이블 | 행 수 | 비고 |
| --- | ---: | --- |
| `Facility` | 3,064 | 원본 7,332행 중 운동시설 3,103행, 옛 버전 39행 제외 |
| `Facility_sport` | 2,724 | 종목을 특정할 수 없는 시설(체육관·다목적경기장 등) 697곳은 행 없음. 상세 화면에서는 홈 화면 분류처럼 '기타'로 표시 |
| `Facility_apply` | 3,140 | 신청방법 정보가 없는 시설은 행 없음 |
| `Fee_detail` | 3,064 | 모든 시설 1행 |
| `Location` | 3,064 | 모든 시설 1행 |
| `Operating_hours` | 3,064 | 모든 시설 1행 |
| `Closed_day` | 1,337 | 행이 없으면 연중무휴이거나 요일로 표현할 수 없는 휴관(명절·격주 등)뿐인 시설 |
| `sido` / `sigungu` | 16 / 256 | 2026-10-01 행정구역 전체 |
| `Exercise_list` | 29 | 기존 12개 + 시설 데이터에서 나온 종목 17개 |

시도별로는 경기 669, 경남 446, 경북 361, 전남광주 251, 인천 222곳 순입니다. **서울은 29곳뿐**인데, 원본의 서울 데이터 823행 대부분이 회의실·강의실이기 때문입니다. 종목별로는 축구 496, 테니스 323, 게이트볼 255, 풋살 230, 족구 217곳 순입니다.

## ERD와 다른 점

ERD를 그대로 따르되, 아래 네 가지는 데이터나 정규화 의도에 맞지 않아 바꿨습니다. ERD에도 반영이 필요합니다.

| 항목 | ERD | 변경 | 이유 |
| --- | --- | --- | --- |
| `Facility.phone` | NOT NULL | NULL | 운동시설의 약 8%(243곳)가 전화번호 없음 |
| `Facility_apply` PK | `facility_id` 단독, AUTO_INCREMENT | `(facility_id, apply_method)` | 시설 하나에 신청방법이 여러 개라 따로 뺀 테이블(1NF)이므로 `facility_id`만으로는 PK가 안 됨 |
| `Closed_day` PK | `facility_id` 단독, `day_of_week` NULL | `(facility_id, day_of_week)`, NOT NULL | 위와 같은 이유. 휴관 요일이 여러 개 |
| `day_of_week` 값 | 0~6 또는 1~7 미정 | 1=월 … 7=일, **8=공휴일** | 공휴일 휴관이 매우 많아 별도 값으로 둠 |
| `Facility.amenities` | 없음 | `VARCHAR(300) NULL` 추가 | 기능 명세의 시설 정보에 부대시설이 있음. 원본 `부대시설정보`(1,163곳) |

시설 하위 테이블 6개의 FK는 `ON DELETE CASCADE`입니다. 시설을 지우면 상세정보도 함께 지워집니다.

## 컬럼별 정제 규칙

### 운동시설 판별과 종목

원본 `시설` 컬럼은 `축구장+테니스장`처럼 유형이 `+`로 나뉘어 있습니다.

1. 유형에 운동시설(축구장, 체육관, 게이트볼장 등 30종)이 하나라도 있으면 포함.
2. 유형이 다목적실·강의실 등이어도 시설명 마지막 단어가 종목 공간이면 포함 (예: `대명3동 행정복지센터 탁구장`).
3. 유형이 `기타`이면 시설명에 종목이나 `체육관`·`운동장`·`경기장` 같은 단어가 있고, `주차장`·`회의실`·`매점`·`숙소` 같은 부속 공간 단어가 없을 때 포함.

종목은 유형(`풋살장`→풋살)과 시설명(`OO국민체육센터 수영장`→수영)에서 모두 뽑습니다. `금정구`(정구), `분당구`(당구), `수영구`(수영), `업사이클`(사이클) 같은 지명·단어는 걸러냈습니다.

### 위치 (`Location`)

- **시군구 코드**: 주소의 시도·시군구 이름이 현행 코드표와 맞으면 그 코드를 씁니다(3,055곳). 주소에 시군구가 없거나 폐지된 구(인천 중구·동구)면 위도·경도가 속한 행정구역 경계로 판정합니다(48곳).
- **옛 행정구역명 교체** (237건): `광주광역시`, `전라남도` → `전남광주통합특별시`, `전라북도` → `전북특별자치도`, `강원도` → `강원특별자치도`, 오타 `서울특별서`·`울산` 수정, 인천 `중구`·`동구` → 좌표로 찾은 `제물포구`/`영종구`.
- `road_address`는 도로명주소, 없으면 지번주소(543곳).
- 좌표가 주소와 다른 시도를 가리키는 2곳은 좌표를 NULL로 비웠습니다. 지도 표시 시 좌표가 없는 시설을 처리해야 합니다.

### 요금 (`Fee_detail`)

ERD 메모의 규칙을 따릅니다.

| 상황 | `is_paid` | `min_fee` | `max_fee` |
| --- | --- | --- | --- |
| 무료 | FALSE | 0 | NULL |
| 유료, 요금 공개 | TRUE | 원본 값 | 원본 값 |
| 유료, 요금 미공개 (507곳) | TRUE | NULL | NULL |

- `base_usage_min`: 원본 `사용기준시간(분)`은 그대로 사용하고, 단위 표기가 없는 구형 `사용기준시간`은 시간에서 분으로 변환. `0`은 NULL.
- `overtime_unit_min`: 원본 `초과사용단위시간(분)`은 그대로 사용하고, 구형 `1시간`, `30분` 표기는 60, 30으로 변환. `0`은 NULL.
- `overtime_fee`: 원본에 초과 최저·최고 요금이 따로 있지만 ERD 컬럼이 하나라 **초과 최저요금**을 넣었습니다.

화면에서는 `is_paid = FALSE`면 "무료", `min_fee IS NULL`이면 "요금 문의", `min_fee = max_fee`면 한 값, 아니면 "최저~최고"로 보여주면 됩니다.

원본 `유료사용여부`는 `Y/N`과 `1/0` 표기를 모두 인식합니다.

### 운영시간 (`Operating_hours`)

`HH:MM` → `HH:MM:00`. 종료시각 `00:00`(자정까지 운영)은 `24:00:00`으로 저장했습니다. 주말 시간이 없는 시설이 많습니다(NULL).

### 신청방법 (`Facility_apply`)

106가지 표기를 8개 값으로 묶었습니다: `인터넷`, `방문`, `전화`, `팩스`, `이메일`, `우편`, `공문`, `자유이용`. 예: `공유누리예약접수`, `온라인대관` → 인터넷 / `현장접수`, `신청서` → 방문 / `상시개방`, `일일입장` → 자유이용. 분류할 수 없는 `추첨`, `선착순` 등 29건은 버렸습니다.

### 휴관일 (`Closed_day`)

원본은 `월+1월 1일+설 연휴+추석 연휴`처럼 자유롭게 쓰여 있습니다(286가지).

- 매주 쉬는 요일(`월`, `매주 일요일`, `주말`, `평일`)과 공휴일(`공휴일`, `법정공휴일`, `국경일`)만 저장합니다.
- `1월 1일`, `설·추석 연휴`, `근로자의 날`, `둘째·넷째 주 월요일`, `동절기` 등은 요일로 표현할 수 없어 버렸습니다(1,212곳에서 일부 버림). 그래서 `Closed_day`는 "매주 쉬는 날"로만 해석해야 합니다.
- 대신 원문을 `Facility.closed_day_note`(VARCHAR(100))에 공백만 정리해 그대로 저장합니다(2026-12-03 결정). 원본 최대 79자. 상세 화면은 휴관일 아래에 원문을 괄호로 보여주되, 원문이 요일·공휴일·연중무휴만으로 되어 있어 `Closed_day`와 같은 뜻이면 숨깁니다(예: `법정 공휴일`, `매주 월요일` → 숨김 / `설 연휴+추석 연휴` → 표시). 검색은 `Closed_day`로만 합니다. `Closed_day` 행이 없는 2,193곳 중 718곳은 원문에 설·추석 등 명절 휴관이 있는데, 화면에서는 "정기 휴관일 없음"으로만 보이던 문제를 막기 위해서입니다(나머지는 대부분 연중무휴 1,323곳).

### 시설 (`Facility`)

- `image_url`: 원본 `시설사진정보`를 넣었지만 **대부분 이미지 파일이 아니라 시설 소개 웹페이지 주소**입니다. `<img>`가 아닌 링크로 쓰세요.
- `reservation_url`: 원본에 없는 컬럼입니다. 홈페이지 주소가 예약 사이트(`yeyak`, `reserv`, `rental`, `eshare`, `share.gg` 등)로 보이면 같은 값을 넣었습니다.
- URL에 스킴이 없으면(`www.…`) `http://`를 붙였습니다.
- `area`(㎡), `capacity`는 0이거나 숫자가 아니면 NULL.
- `amenities`: 원본 `부대시설정보`의 `+`를 쉼표로 바꿔 저장. `없음`은 NULL.
- `closed_day_note`: 원본 `휴관일`을 공백만 정리해 그대로 저장(100자까지). 비어 있으면 NULL. 위 "휴관일" 참고.
- 같은 이름·주소에 유형만 다른 시설(예: `온산운동장운동시설`의 축구장·풋살장)은 이름 뒤에 유형을 붙였고, 그래도 같은 이름이면 `(2)`처럼 번호를 붙였습니다(원본에 요금만 다른 같은 이름 행이 있음).
- 이름·주소·유형이 같고 `데이터기준일자`만 다른 행은 최신 것만 남겼습니다(39행 제외).
- `facility_id`는 시군구 코드 → 시설명 순으로 1부터 부여합니다. 같은 원본으로 다시 만들면 같은 번호가 나옵니다.

### DB에 넣지 않은 원본 컬럼

`개방장소명`, `설비`(`부대시설정보`의 일부), `관리기관명`, `담당부서명`, `데이터기준일자`, `제공기관코드`·`제공기관명`, `사용료원문`·`초과사용료원문`, `초과최고요금`. 필요하면 ERD에 컬럼을 추가하고 ETL에 매핑을 더합니다. 정제 결과 CSV(`facility_clean.csv`)에서 원본 행 번호로 대조할 수 있습니다.

## 로컬 DB에 적용

DB 컨테이너가 떠 있고 `community_draft.sql`이 이미 적용된 상태에서, 프로젝트 루트에서 실행합니다.

```bash
# 1) 정제 (선택. facility_seed.sql이 커밋되어 있으므로 정제 규칙을 바꿀 때만 실행.
#    data/raw의 엑셀과 행정동 경계 파일 필요, etl/README.md 참고)
./etl/.venv/Scripts/python.exe etl/src/facility_etl.py

# 2) 시설 테이블 생성 (시설 테이블만 DROP 후 재생성)
docker compose cp database/facility_draft.sql mysql:/tmp/facility_draft.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/facility_draft.sql'

# 3) 데이터 적재
docker compose cp data/processed/facility_seed.sql mysql:/tmp/facility_seed.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/facility_seed.sql'
```

`facility_seed.sql`은 하나의 트랜잭션으로 실행되며 여러 번 실행해도 됩니다. 실행할 때마다 다음을 합니다.

- 시설 7개 테이블을 비우고 다시 채움
- `sido`, `sigungu`를 현행 행정구역 전체로 채움(기존 행은 이름만 갱신). 현행 코드표에 없는 시군구는 회원이 쓰고 있지 않을 때만 삭제
- `Exercise_list`에 없는 종목만 추가(기존 종목 번호는 그대로)

회원·커뮤니티·게시글 데이터는 건드리지 않습니다. 단, `community_draft.sql`을 다시 실행하면 시설 테이블도 함께 지워지므로 2), 3)을 다시 해야 합니다.

## 조회 예시

```sql
-- 경기도에서 풋살할 수 있는 무료 시설
SELECT f.facility_id, f.facility_name, sg.sigungu_name, l.road_address
FROM Facility f
JOIN Facility_sport fs ON fs.facility_id = f.facility_id
JOIN Exercise_list e   ON e.exercise_id = fs.exercise_id
JOIN Location l        ON l.facility_id = f.facility_id
JOIN sigungu sg        ON sg.sigungu_code = l.sigungu_code
JOIN Fee_detail fd     ON fd.facility_id = f.facility_id
WHERE e.exercise_name = '풋살' AND sg.sido_code = 41 AND fd.is_paid = FALSE
ORDER BY f.facility_name;
```

## 백엔드·프론트엔드

API 명세는 [`docs/api/facility.md`](api/facility.md)에 있습니다.

| 위치 | 내용 |
| --- | --- |
| `backend/src/routes/facility.routes.ts` | `GET /api/facilities`, `GET /api/facilities/:facilityId` (비회원 가능) |
| `backend/src/services/facility.service.ts` | 검색 조건 검증, 예약 안내 문구 만들기 |
| `backend/src/repositories/facility.repository.ts` | 검색·상세 SQL, 인터넷 예약 가능 판정 SQL |
| `frontend/src/pages/FacilityListPage.tsx` | `/facilities` 검색 화면. 검색 조건은 URL 쿼리에 저장(새로고침·뒤로 가기·공유 가능) |
| `frontend/src/pages/FacilityDetailPage.tsx` | `/facilities/:facilityId` 상세 화면 |
| `frontend/src/utils/facility.ts` | 요금·시간·휴관일 표시, 카카오맵 링크 |
| `frontend/src/pages/HomePage.tsx` | `/` 홈. 화면 끝까지 이어지는 띠 4개: ① 바로가기(무료·오늘 여는·인터넷 예약·퇴근 후) + 종목별 찾기(시설 수) ② 지역별로 찾기(시도별 시설 수 타일 + 시군구 검색) ③ 회원 맞춤 추천(거주 시군구 + 관심 종목)·인기 커뮤니티 ④ 이용 안내. 시설 수는 `GET /api/facilities/stats`(GROUP BY 집계) |

커뮤니티 목록은 홈에 자리를 내주고 `/` → `/communities`로 옮겼습니다.

기능 명세와의 대응:

| 명세 | 구현 |
| --- | --- |
| 시/도, 시/군/구로 검색 | `sidoCode`, `sigunguCode` |
| 운동종목별 검색 | `exerciseId` |
| 휴관일에 따른 필터링 | `openDay`: 고른 요일(또는 공휴일)에 휴관하지 않는 시설, `everyday`: 정기 휴관일 없는 시설 |
| 평일·주말 운영시간에 따른 검색 | `hoursType` + `from`/`to`: 그 시간대를 운영하는 시설 |
| 유료 사용 여부에 따른 검색 | `paid=free\|paid` |
| 인터넷 예약 불가 시설은 예약 방식 안내 | `reservation.guide` (신청방법·전화번호로 만든 문장) |
| 인터넷 예약 가능 시설은 공식 예약 사이트 링크 | `reservation.url` → "공식 예약 사이트로 이동" 버튼 |
| 위치·운영시간·휴관일·사용료·수용 인원·부대시설·연락처·신청방법 | 상세 화면 "시설 정보". 값이 없으면 `-` |

## 남은 일

- [ ] ERD에 위 "ERD와 다른 점" 반영
- [x] 시설 검색 API 명세 (`docs/api/facility.md`)
- [x] 시설 검색·상세 API와 화면
- [x] 휴관일 원문 표시: `Facility.closed_day_note` 추가 (2026-12-03, 마이그레이션 `20261203_facility_closed_day_note.sql`). `facility_seed.sql`에 3,064곳 원문 반영 완료. 팀 원본 엑셀로 ETL을 돌려 현재 시드와 같은지 한 번 확인 필요
- [x] 지도 표시: 상세 화면 "위치" 카드에 OpenStreetMap 임베드, 카카오맵 링크는 크게 보기용으로 유지
- [ ] ERD 확정 후 `database/schema.sql`로 이전
