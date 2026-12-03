# ERD

공공 체육시설 검색 사이트의 데이터베이스 설계입니다.

## 이 문서의 용도
- **기준은 팀 ERD(ERDCloud)**입니다. 아래 그림(`erd.drawio.svg`)은 ERD를 그대로 옮긴 것으로, ERD가 빠짐없이 반영됐는지 확인하는 용도입니다.
- ERD와 실제 스키마(`database/community_draft.sql`, `database/facility_draft.sql`)가 다르거나, 개발하면서 바뀐 점은 **"반영 필요 사항"**에 모아 관리합니다. 반영이 끝나면 체크하고, ERD와 그림을 함께 고칩니다.
- **현재 상태 (2026-12-03)**: 팀 원본 ERD(`논리적설계`)에 개발 반영사항을 업데이트했습니다. 테이블 16개, FK 21개(Post 복합 FK 2줄 포함)를 SQL Export로 대조했고, **`Facility.image_url` 하나만 다릅니다**(팀 결정으로 ERD에서 제외, 아래 "남은 사항" 참고). 기준 커밋: `a417d4a`.
- **추가 결정 (2026-12-03 저녁)**: `Facility.closed_day_note`(휴관일 원문)를 추가했습니다. SQL·코드·그림과 팀 원본 ERD(ERDCloud `논리적설계`) 모두 반영했습니다. 같은 날 `Community.owner_id` 삭제 규칙을 RESTRICT → CASCADE로 바꿨습니다(방장 위임 없음, 회원이 삭제되면 그 회원이 방장인 커뮤니티도 삭제).

![ERD](erd.drawio.svg)

> 그림 수정: `erd.drawio.svg`를 [draw.io](https://app.diagrams.net) 또는 VS Code의 "Draw.io Integration" 확장으로 열어 편집하고 그대로 저장합니다. 같은 파일 안에 편집용 데이터가 들어 있어서 다시 열어 고칠 수 있습니다.

## 반영 필요 사항

### 2026-12-03 반영 완료 (ERDCloud 수정판)
| | 위치 | 이전 ERD | 반영 후 (= 실제 스키마) |
|---|---|---|---|
| [x] | `Facility_apply.apply_method` | PK인데 NULL | PK, NOT NULL, 코멘트에 허용값 8개 |
| [x] | `Facility_apply.facility_id` | AUTO_INCREMENT | 제거 (PK·FK) |
| [x] | `Closed_day.facility_id` | AUTO_INCREMENT, `Operating_hours` 참조 | AUTO_INCREMENT 제거, **`Facility` 참조** (식별 관계) |
| [x] | `Closed_day.day_of_week` | 메모: 0=일~6=토 (또는 1=월~7=일) | PK, NOT NULL, 1=월 … 7=일, 8=공휴일 (CHECK 1~8) |
| [x] | 시군구 코드 메모 | 법정동/행정동 중 고민 필요 | 행정표준코드(시도 2자리, 시군구 5자리), 2026-10-01 행정구역 |
| [x] | `Community.owner_id` | (예전 카피 기준) 없음 | `Member` FK, 비식별 관계 |
| [x] | `Community.sigungu_code` | 없음 (2026-12-01 SQL에 추가됨) | `INT NULL`, 활동 지역, `sigungu` FK, 비식별 관계 |
| [x] | 삭제 규칙 (CASCADE) | 표시 없음 | ERD 메모로 추가: 커뮤니티·게시글·회원·시설 하위 테이블 CASCADE, `Community.owner_id`만 RESTRICT (→ 2026-12-03 저녁 CASCADE로 변경, 아래 변경 이력) |
| [x] | 팀 원본 ERD 반영 | 카피에만 반영됨 | 원본(`논리적설계`)에 반영: `apply_method` NOT NULL, `Closed_day` 코멘트, `Community.sigungu_code`, 메모 3개 |

### 남은 사항
| | 위치 | 현재 ERD | 실제 스키마 (SQL) | 고칠 쪽 | 비고 |
|---|---|---|---|---|---|
| [ ] | `Facility.image_url` (시설사진정보) | 없음 (**팀 결정: 사진 대신 위치정보로 지도 표시**) | 있음 `VARCHAR(500) NULL` | SQL·코드 | 시설 담당과 협의 후 제거. 사용처: `database/facility_draft.sql`, `etl/src/facility_etl.py`(+`data/processed/facility_seed.sql` 재생성), `backend/src/repositories/facility.repository.ts`, `frontend/src/api/types.ts`, `frontend/src/pages/FacilityDetailPage.tsx`(시설 소개 링크로 사용 중), `docs/api/facility.md`, `docs/facility_dev.md` |
| [ ] | `Facility.closed_day_note` 값 검증 | 있음 (ERDCloud 반영 완료) | `facility_seed.sql`에 3,064곳 값 추가 (2026-12-03) | 데이터 (확인만) | 팀 원본 엑셀로 ETL을 다시 돌렸을 때 현재 `facility_seed.sql`과 같은지 한 번 확인. 이번 값은 다른 버전의 엑셀에서 뽑아 `facility_id`로 맞춰 넣었음(`Closed_day` 1,337행이 완전히 일치하는 것으로 대응 확인) |
| [ ] | `Facility` ↔ `Fee_detail`·`Location`·`Operating_hours` | 1:0..1 (ERDCloud 관계선 끝에 ○ 표시) | 모든 시설에 1행씩 적재 | ERDCloud | 요구사항도 1:1이라 관계선을 1:1(필수)로 바꿔야 함. 레포 그림(`erd.drawio.svg`)은 1:1로 반영함 |
| [ ] | `Post.updated_at` (수정일) | 없음 | 없음 | ERD·SQL (기능 개발 시) | `docs/community_spec.md` 게시글 7번(선택 기능)에 "ERD 변경 필요"로 표시됨 |
| [ ] | `database/schema.sql` | — | 비어 있음 (draft 파일 2개에 나뉘어 있음) | SQL | ERD 확정 후 `schema.sql`로 합치기 (README 규칙) |

새로 발견한 차이는 "남은 사항" 표에 행을 추가합니다.

### ERDCloud에서 고칠 때 참고
- **PK 지정**: 기존 컬럼을 PK로 바꾸는 기능이 없습니다. 테이블 위 노란 `+`(키 필드)로 새 PK 행을 만들고, 예전 행은 삭제합니다.
- **관계선 바꾸기**: 자식 테이블의 FK 컬럼을 지우면 관계선도 함께 지워집니다. 그다음 관계선 도구로 부모 → 자식을 다시 연결하고 식별/비식별을 고릅니다.
- **주의**: 관계선을 만들면 부모 PK의 코멘트(`AUTO_INCREMENT`)까지 복사됩니다. 새로 생긴 FK의 코멘트는 지워야 합니다.
- **확인**: 하단 Export → "ADD NON IDENTIFYING RELATIONSHIP CONSTRAINT" 체크 → SQL Preview로 전체 FK를 볼 수 있습니다.

## ERD 변경 이력

### 2026-12-03판 (초기판 대비)
| 항목 | 초기판 | 현재 | 이유 |
|---|---|---|---|
| `Member.gender`, `birth_date` | NOT NULL | NULL | 회원가입 필수값을 아이디·비밀번호·이름·닉네임으로 줄임 |
| `Exercise_list.exercise_name` | — | UNIQUE | 같은 종목 중복 방지 |
| `Community.description` | 없음 | `VARCHAR(500) NULL` | 커뮤니티 소개글 |
| `Community.owner_id` | 없음 | `Member` FK | 방장 구분 (`Community_Member`를 참조하면 INSERT 순서가 막힘) |
| `Community_Member.role` | 없음 | `ENUM('MEMBER','ADMIN')`, 기본값 `'MEMBER'` | 커뮤니티 관리자 |
| `Facility.phone` | NOT NULL | NULL | 운동시설의 약 8%(243곳)가 전화번호 없음 |
| `Facility.amenities` | 없음 | `VARCHAR(300) NULL` | 기능 명세의 부대시설 정보 |
| `Facility.closed_day_note` | 없음 | `VARCHAR(100) NULL` | 팀 결정(2026-12-03): `Closed_day`에 담지 못하는 명절·격주 휴관 때문에 `Closed_day` 행이 없는 시설 중 718곳(원문에 설·추석 등 명절 휴관이 있음)이 정기 휴관일 없음으로 보여서, 원문을 표시용으로 보존. 시설의 단일값 속성이라 변환 규칙 1에 따라 `Facility` 컬럼. 검색은 계속 `Closed_day`로 함 |
| `Facility.image_url` | `VARCHAR(500) NULL` | **제외** | 팀 결정(2026-12-03): 사진 대신 `Location`의 위도·경도로 지도 표시. 원본 값도 대부분 이미지가 아닌 소개 웹페이지 주소였음 |
| `Facility_apply` PK | `facility_id` 단독 | `(facility_id, apply_method)` | 시설 하나에 신청방법이 여러 개 |
| `Closed_day` PK | `facility_id` 단독, `day_of_week` NULL | `(facility_id, day_of_week)`, NOT NULL | 휴관 요일이 여러 개 |
| `Closed_day` 연결 | `Operating_hours` | `Facility` | 시설의 휴관일 |
| `Community.owner_id` 삭제 규칙 | RESTRICT (방장인 커뮤니티가 있으면 회원 삭제 불가) | **CASCADE** | 팀 결정(2026-12-03 저녁): 방장 위임을 두지 않고, 방장이 나가면 커뮤니티를 삭제. 회원이 삭제되면 그 회원이 방장인 커뮤니티도 삭제. 관계(회원 1:N 커뮤니티, 변환 규칙 3-1)와 컬럼은 그대로이고 삭제 규칙만 바뀜. `database/migrations/20261203_community_owner_cascade.sql` |
| `Community.sigungu_code` | 없음 | `INT NULL`, `sigungu` FK | 커뮤니티 활동 지역 (2026-12-01, `database/migrations/20261201_community_activity_region.sql`). 기존 커뮤니티는 NULL로 보존 |

## 설계 메모 (ERD 메모 + 현재 결정 사항)

### 관계와 정규화
- **시군구 ↔ 회원 (1:N)**: 시군구 PK를 회원 FK로 넣었습니다. 거주지는 선택 입력이라 NULL을 허용합니다.
- **M:N 해소**: 커뮤니티↔회원은 `Community_Member`, 운동종목↔회원은 `Member_favor`, 시설↔운동종목은 `Facility_sport`로 풀었습니다. 모두 두 FK를 묶은 복합 PK라서 같은 조합을 두 번 넣을 수 없습니다.
- **운동종목 ↔ 커뮤니티 (1:N)**: 운동종목 PK를 커뮤니티 FK로 넣었습니다.
- **시군구 ↔ 커뮤니티 (1:N, 활동 지역)**: `Community.sigungu_code`가 `sigungu`를 참조합니다. 기존 커뮤니티를 보존하려고 NULL을 허용하며, 신규 커뮤니티는 화면에서 시군구를 필수로 고릅니다.
- **방장 (`Community.owner_id`)**: `Community_Member`가 아니라 `Member`를 참조합니다. `Community_Member`를 참조하면 두 테이블이 서로를 먼저 요구해서 INSERT 순서가 막히기 때문입니다. 커뮤니티를 만들 때 방장의 `Community_Member` 행을 같은 트랜잭션에서 함께 넣습니다.
- **커뮤니티 역할 (`Community_Member.role`)**: `MEMBER` / `ADMIN`. 관리자는 방장이 승격시킵니다. 방장 자신은 `owner_id`로 구분합니다.
- **커뮤니티 회원 ↔ 게시글 (1:N)**: `Post (member_id, community_id)`가 `Community_Member`를 복합 FK로 참조합니다. 그래서 커뮤니티에 가입한 회원만 글을 쓸 수 있고, 이 규칙을 DB가 보장합니다.
- **게시글·회원 ↔ 댓글 (1:N)**: 댓글 테이블에 게시글과 회원 PK를 FK로 넣었습니다. 로그인한 회원은 커뮤니티 가입 여부와 관계없이 댓글을 쓸 수 있습니다.
- **신청방법 (`Facility_apply`)**: 원본에는 "방문+전화"처럼 여러 값이 한 칸에 들어 있어서 1NF 위반입니다. 별도 테이블로 빼고 PK를 `(facility_id, apply_method)`로 했습니다. 값은 `인터넷`, `방문`, `전화`, `팩스`, `이메일`, `우편`, `공문`, `자유이용` 8가지입니다.
- **휴관일 (`Closed_day`)**: "월+화"처럼 여러 값이 들어가면 1NF 위반이라 별도 테이블로 뺐습니다. PK는 `(facility_id, day_of_week)`이고, `day_of_week`는 1=월 … 7=일, 8=공휴일입니다(CHECK 1~8). 행이 없으면 연중무휴이거나, 매주 반복되지 않는 휴관(명절·격주 등)만 있는 시설입니다. 원문은 `Facility.closed_day_note`에 표시용으로 따로 보존합니다(정규화된 `Closed_day`는 검색용, 원문은 사람이 읽는 용도).
- **시도 분리 (3NF)**: 시군구 코드 → 시도 → 시도 이름의 이행종속을 없애려고 `sido` 테이블을 따로 뺐습니다. 예) 충청남도 천안시 동남구 병천면 충절로 1600 → 시군구 코드 44131(천안시 동남구), 도로명주소 "병천면 충절로 1600".
- **시군구 코드**: 행정표준코드(시도 2자리, 시군구 5자리)를 씁니다. 2026-10-01 기준 행정구역 전체(시도 16, 시군구 256)를 적재했습니다.
- **삭제 규칙**: 시설 하위 테이블 6개는 `ON DELETE CASCADE`입니다. 커뮤니티를 지우면 가입 정보 → 게시글 → 댓글이 함께 지워집니다. 회원을 지우면 그 회원이 방장인 커뮤니티도 함께 지워집니다(`Community.owner_id` CASCADE, 2026-12-03 결정. 방장 위임 없음). 방장이 커뮤니티에서 탈퇴하면 백엔드가 커뮤니티를 삭제하고, 방장이 아닌 회원이 나가면 커뮤니티는 유지됩니다.

### 요금 (`Fee_detail`)
- `base_usage_min`, `overtime_unit_min`: 분 단위입니다. 최대 65,535분이면 충분해서 SMALLINT를 씁니다.
- `is_paid`: 유료/무료 두 가지 값이고, 검색 필터에 쓰기 때문에 NOT NULL입니다.
- `min_fee`, `max_fee`, `overtime_fee`: 원 단위이고, 음수가 없어서 UNSIGNED입니다.

| 상황 | `is_paid` | `min_fee` | `max_fee` |
|---|---|---|---|
| 무료 | FALSE | 0 | NULL |
| 유료, 요금 공개 | TRUE | 원본 값 | 원본 값 |
| 유료, 요금 미공개 | TRUE | NULL | NULL |

`min_fee`만으로는 유료/무료를 구분할 수 없어서 `is_paid`를 따로 둡니다. 원본에 유료인데 최저·최고 요금이 모두 비어 있는 행이 있어서, 요금 미공개는 NULL로 저장합니다.
