# 커뮤니티 기능 개발 문서

현재는 커뮤니티 기능만 개발합니다. 시설 검색·요금·운영시간 등 시설 쪽 테이블은 이 범위에서 제외합니다.

전체 ERD 중 커뮤니티와 그 FK 의존 테이블만 뽑아 [`database/community_draft.sql`](../database/community_draft.sql)에 임시(초안) 스키마로 작성했습니다. ERD가 확정되면 `database/schema.sql`로 옮깁니다.

## 범위

| 포함 | 이유 |
| --- | --- |
| `Community`, `Community_Member`, `Post`, `Comment` | 커뮤니티 기능 본체 |
| `Member` | 커뮤니티 가입·글·댓글 작성 주체 |
| `Member_favor` | 회원 관심 운동 종목 등록·수정 |
| `Exercise_list` | `Community.exercise_id`, `Member_favor.exercise_id`가 참조 |
| `sido`, `sigungu` | `Member.sigungu_code`가 참조 |

제외: `Facility` 및 시설 하위 테이블(`Facility_sport`, `Facility_apply`, `Fee_detail`, `Location`, `Operating_hours`, `Closed_day`).

## 관계

```text
sido 1 ── N sigungu 1 ── N Member
Exercise_list 1 ── N Community
Member 1 ── N Community        → 방장 (owner_id)
Member N ── M Exercise_list    → Member_favor로 해소
Member N ── M Community        → Community_Member로 해소
Community_Member 1 ── N Post
Post 1 ── N Comment
Member 1 ── N Comment
```

## 테이블

### Member (회원)

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `member_id` | INT UNSIGNED | NOT NULL | PK, AUTO_INCREMENT | 회원 번호 |
| `id` | VARCHAR(20) | NOT NULL | UNIQUE | 아이디 |
| `password` | VARCHAR(255) | NOT NULL | | 비밀번호 (해시 저장) |
| `nickname` | VARCHAR(20) | NOT NULL | UNIQUE | 닉네임 |
| `detail_address` | VARCHAR(200) | NULL | | 거주지 상세 주소 |
| `gender` | ENUM('M','F') | NULL | | 성별 (선택 입력) |
| `birth_date` | DATE | NULL | | 생년월일 (선택 입력) |
| `name` | VARCHAR(50) | NOT NULL | | 이름 |
| `sigungu_code` | INT | NULL | FK → `sigungu` | 시군구 주소 (선택 입력) |

### Member_favor (회원 관심 운동)

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `member_id` | INT UNSIGNED | NOT NULL | PK, FK → `Member` | 회원 번호 |
| `exercise_id` | SMALLINT UNSIGNED | NOT NULL | PK, FK → `Exercise_list` | 운동 종목 번호 |

PK는 `(member_id, exercise_id)` 복합키라서 같은 회원이 같은 종목을 두 번 등록할 수 없습니다. 관심 종목은 선택 입력이라 행이 하나도 없는 회원도 있습니다.

### Community (커뮤니티)

활동 지역은 `Community.sigungu_code`가 `sigungu`를 참조합니다. 신규 커뮤니티는 생성 화면에서 시군구를 선택해야 합니다. 기존 데이터는 마이그레이션 후 `NULL`로 보존되며, 방장이 수정 화면에서 지역을 지정할 수 있습니다. `database/community_draft.sql`을 다시 실행하면 기존 데이터가 삭제되므로 운영 중인 로컬 DB에는 아래 마이그레이션을 사용합니다.

```powershell
docker compose cp database/migrations/20261201_community_activity_region.sql mysql:/tmp/community_activity_region.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/community_activity_region.sql'
```

홈 화면의 인기 커뮤니티는 로그인한 회원의 거주 시군구, 같은 시도, 관심 종목 순으로 우선합니다. 같은 조건에서는 가입 회원 수·생성일·ID 순으로 정렬해 최대 5개를 보여줍니다. 관심 종목이나 거주지를 입력하지 않았다면 있는 정보만 사용하고, 둘 다 없거나 비로그인 상태면 전국 인기순입니다. 해당 지역 커뮤니티가 부족하면 다른 지역도 뒤에 표시합니다.

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `community_id` | INT UNSIGNED | NOT NULL | PK, AUTO_INCREMENT | 커뮤니티 번호 |
| `community_name` | VARCHAR(20) | NOT NULL | UNIQUE | 커뮤니티 이름 |
| `description` | VARCHAR(500) | NULL | | 소개글 |
| `created_at` | DATETIME | NOT NULL | DEFAULT CURRENT_TIMESTAMP | 생성일 |
| `exercise_id` | SMALLINT UNSIGNED | NOT NULL | FK → `Exercise_list` | 운동 종목 |
| `owner_id` | INT UNSIGNED | NOT NULL | FK → `Member` | 방장 회원 번호 |

`owner_id`는 `Community_Member`가 아니라 `Member`를 참조합니다. `Community_Member`를 참조하면 두 테이블이 서로를 먼저 요구해 INSERT 순서가 막히기 때문입니다. 커뮤니티를 만들 때 방장의 `Community_Member` 행을 같은 트랜잭션에서 함께 넣습니다.

### Community_Member (커뮤니티 회원)

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `member_id` | INT UNSIGNED | NOT NULL | PK, FK → `Member` | 회원 번호 |
| `community_id` | INT UNSIGNED | NOT NULL | PK, FK → `Community` | 커뮤니티 번호 |
| `role` | ENUM('MEMBER','ADMIN') | NOT NULL | DEFAULT 'MEMBER' | 커뮤니티 내 역할. 관리자는 방장이 승격 |

PK는 `(member_id, community_id)` 복합키라서 같은 회원이 같은 커뮤니티에 두 번 가입할 수 없습니다. 방장은 `role`이 아니라 `Community.owner_id`로 구분합니다.

### Post (게시글)

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `post_id` | INT UNSIGNED | NOT NULL | PK, AUTO_INCREMENT | 게시글 번호 |
| `title` | VARCHAR(100) | NOT NULL | | 제목 |
| `content` | TEXT | NOT NULL | | 내용 |
| `created_at` | DATETIME | NOT NULL | DEFAULT CURRENT_TIMESTAMP | 작성일 |
| `member_id` | INT UNSIGNED | NOT NULL | 복합 FK → `Community_Member` | 회원 번호 |
| `community_id` | INT UNSIGNED | NOT NULL | 복합 FK → `Community_Member` | 커뮤니티 번호 |

인덱스 `idx_post_community_created (community_id, created_at)`: 커뮤니티별 글 목록을 최신순으로 불러오는 쿼리용입니다.

### Comment (댓글)

| 컬럼 | 타입 | NULL | 제약 | 설명 |
| --- | --- | --- | --- | --- |
| `comment_id` | INT UNSIGNED | NOT NULL | PK, AUTO_INCREMENT | 댓글 번호 |
| `content` | VARCHAR(255) | NOT NULL | | 내용 |
| `post_id` | INT UNSIGNED | NOT NULL | FK → `Post` | 게시글 |
| `member_id` | INT UNSIGNED | NOT NULL | FK → `Member` | 작성자 |
| `created_at` | DATETIME | NOT NULL | DEFAULT CURRENT_TIMESTAMP | 작성일 |

### 참조용 테이블

| 테이블 | 컬럼 |
| --- | --- |
| `Exercise_list` | `exercise_id` SMALLINT UNSIGNED PK AUTO_INCREMENT, `exercise_name` VARCHAR(20) NOT NULL UNIQUE |
| `sido` | `sido_code` TINYINT PK, `sido_name` VARCHAR(20) NOT NULL |
| `sigungu` | `sigungu_code` INT PK, `sigungu_name` VARCHAR(20) NOT NULL, `sido_code` TINYINT FK → `sido` |

## 설계 결정

- **게시글은 커뮤니티 회원을 참조합니다.** `Post (member_id, community_id)`가 `Community_Member`를 복합 FK로 참조하므로, 해당 커뮤니티에 가입한 회원만 글을 쓸 수 있습니다. 이 규칙을 DB가 보장하므로 API에서 따로 검사하지 않아도 FK 오류가 납니다.
- **댓글은 회원을 직접 참조합니다.** ERD대로 `Comment.member_id`는 `Member`를 참조하며, 로그인한 회원이면 커뮤니티 가입 여부와 관계없이 댓글을 쓸 수 있도록 정했습니다.
- **삭제 동작은 CASCADE입니다.** 커뮤니티를 지우면 가입 정보 → 게시글 → 댓글이, 커뮤니티에서 탈퇴하면 그 회원이 쓴 게시글 → 댓글이, 게시글을 지우면 댓글이 함께 지워집니다. 회원을 지우면 그 회원이 방장인 커뮤니티도 함께 지워집니다(`Community.owner_id` CASCADE, 2026-12-03). 방장이 커뮤니티에서 탈퇴하면 백엔드가 커뮤니티를 삭제합니다. 방장이 아닌 회원이 나가도 커뮤니티는 유지됩니다.
- **관리 권한은 방장 + 관리자입니다.** 방장(`Community.owner_id`)과 관리자(`Community_Member.role = 'ADMIN'`)는 커뮤니티 안의 모든 게시글·댓글을 삭제할 수 있습니다. 승격·강등은 방장만, 글·댓글 수정은 작성자만 할 수 있습니다.
- **시각은 한국 시간(KST)으로 저장합니다.** 백엔드가 DB에 연결할 때마다 `SET time_zone = '+09:00'`을 실행하므로, DB가 Docker(UTC)든 로컬 MySQL이든 `DEFAULT CURRENT_TIMESTAMP`가 한국 시간으로 들어갑니다.
- **임시 테이블(`CREATE TEMPORARY TABLE`)은 쓰지 않습니다.** MySQL 임시 테이블은 FK를 지원하지 않고 접속이 끊기면 사라지므로 일반 테이블로 만듭니다.

## 로컬 DB에 적용

`community_draft.sql`은 맨 위에서 `DROP TABLE IF EXISTS`로 같은 이름의 테이블을 지운 뒤 다시 만듭니다. 기존 데이터가 함께 지워지니 주의하세요.

DB 컨테이너가 떠 있는 상태(`docker compose up -d`)에서 프로젝트 루트에서 실행합니다. PowerShell과 Git Bash 모두 같은 명령을 씁니다.

```bash
docker compose cp database/community_draft.sql mysql:/tmp/community_draft.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/community_draft.sql'
```

생성 확인:

```bash
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" -e "SHOW TABLES;"'
```

이미 이전 버전의 `community_draft.sql`로 만든 DB라면, 데이터를 지우지 않고 아래 마이그레이션만 실행합니다. (관리자 역할 컬럼, CASCADE, 성별·생년월일 선택 입력)

```bash
docker compose cp database/migrations/20261129_community_roles_cascade.sql mysql:/tmp/m.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/m.sql'
```

이어서 테스트용 기초 데이터(시도·시군구 일부, 운동 종목)를 넣습니다. 회원가입의 거주지 선택과 커뮤니티 생성에 필요합니다.

```bash
docker compose cp database/community_seed.sql mysql:/tmp/community_seed.sql
docker compose exec mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/community_seed.sql'
```

## 실행

1. `backend/.env`에 `JWT_SECRET`(32자 이상 임의 문자열)을 넣습니다. 예시는 `backend/.env.example`에 있습니다.
2. 위 순서대로 DB를 띄우고 스키마와 기초 데이터를 넣습니다.
3. 터미널 두 개에서 각각 실행합니다.

```bash
npm run dev:backend   # http://localhost:3000/api
npm run dev           # http://localhost:5173
```

API 목록은 [`docs/api/community.md`](api/community.md)에 있습니다.

## 구현 구조

| 위치 | 내용 |
| --- | --- |
| `backend/src/routes` | URL과 로그인 필요 여부(`requireAuth`, `optionalAuth`) |
| `backend/src/controllers` | 요청 값을 꺼내 서비스 호출, 응답 형식 `{ status, data }` |
| `backend/src/services` | 입력 검증, 권한(방장·작성자) 확인, 트랜잭션 |
| `backend/src/repositories` | SQL |
| `backend/src/utils/token.ts` | JWT 발급·검증 (HS256, 수명 1일) |
| `frontend/src/auth` | 토큰 보관(localStorage), 로그인 상태 |
| `frontend/src/api/client.ts` | API 호출, 401이면 자동 로그아웃 |
| `frontend/src/pages` | 화면 |


## 남은 일

- [x] `community_draft.sql`을 로컬 MySQL에서 실행해 오류 없는지 확인 (Docker MySQL 8.0, 2026-11-26)
- [x] 테스트용 기초 데이터(`sido`, `sigungu`, `Exercise_list`) 작성 (`database/community_seed.sql`)
- [x] 커뮤니티 삭제·탈퇴·게시글 삭제 시 글·댓글 처리: CASCADE (2026-11-29)
- [x] 커뮤니티 관리자(승격·강등, 글·댓글 삭제 권한) (2026-11-29, API 시나리오 34건 통과)
- [ ] 회원 탈퇴 기능 (방장 위임 없음. 방장인 커뮤니티는 DB CASCADE로 함께 삭제되니, 탈퇴 전에 삭제될 커뮤니티를 안내할 것)
- [x] ERD에 `Community_Member.role`, CASCADE, 성별·생년월일 NULL 반영 (2026-12-03, `docs/erd/README.md`. CASCADE는 ERD 메모로 표시)
- [x] 댓글 작성 권한 결정: 로그인한 회원이면 누구나
- [x] 커뮤니티 API 명세 작성 (`docs/api/community.md`)
- [ ] Docker로 DB를 띄워 회원가입부터 댓글까지 화면에서 직접 확인
- [ ] ERD 확정 후 `database/schema.sql`로 이전
