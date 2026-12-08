# Sports Facility Hub 실행 가이드

이 문서는 제출용 소스 코드를 새 Windows 컴퓨터에서 실행하는 순서입니다. 명령은 **프로젝트 루트 폴더의 PowerShell**에서 실행합니다. 현재 시설 검색·상세 조회, 회원 인증, 커뮤니티·게시글·댓글 기능이 구현되어 있습니다.

## 1. 준비 프로그램

- Node.js 22.14 이상(22.x) 또는 24.x, npm 10 이상
- Docker Desktop(MySQL 8.0 실행용)
- Python 3.13(원본 엑셀을 다시 정제할 때만 필요)

ZIP을 풀고 `sports-facility-hub` 폴더를 VS Code로 엽니다. 이후 명령은 VS Code 터미널에서 실행합니다.

## 2. 의존성 및 환경변수

```powershell
npm ci
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

복사한 `.env` 파일을 편집합니다. 루트 `.env`의 `MYSQL_PASSWORD`와 `backend/.env`의 `DB_PASSWORD`를 **같은 새 비밀번호**로 설정합니다. `MYSQL_ROOT_PASSWORD`는 다른 비밀번호로 설정하고, `backend/.env`의 `JWT_SECRET`은 32자 이상의 임의 문자열로 바꿉니다. `DB_PORT`는 두 파일에서 동일하게 유지합니다. 예시의 `replace_with_...` 값을 그대로 사용하지 마세요. 실제 비밀번호·키는 ZIP에 포함하지 않았습니다.

`frontend/.env`의 기본 API 주소는 `http://localhost:3000/api`입니다. 카카오맵 키는 선택 사항이며, 비워 두면 상세 화면에서 OpenStreetMap을 사용합니다.

## 3. MySQL과 초기 데이터 준비(새 DB에서 한 번만)

Docker Desktop을 켠 후 실행합니다.

```powershell
npm run db:up
```

아래 SQL은 **빈 개발 DB를 처음 구성할 때만** 순서대로 실행합니다. `community_draft.sql`과 `facility_draft.sql`은 기존 테이블을 삭제하므로, 데이터가 있는 DB에는 다시 실행하지 마세요.

```powershell
docker compose cp database/community_draft.sql mysql:/tmp/community_draft.sql
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/community_draft.sql'

docker compose cp database/community_seed.sql mysql:/tmp/community_seed.sql
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/community_seed.sql'

docker compose cp database/facility_draft.sql mysql:/tmp/facility_draft.sql
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/facility_draft.sql'

docker compose cp data/processed/facility_seed.sql mysql:/tmp/facility_seed.sql
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --default-character-set=utf8mb4 -u"$MYSQL_USER" "$MYSQL_DATABASE" < /tmp/facility_seed.sql'
```

`data/processed/facility_seed.sql`은 정제된 시설 데이터가 들어 있는 제출 파일입니다. 실제 원본 엑셀과 경계 파일은 용량 때문에 포함하지 않았으며, ETL 재실행 방법과 출처는 [ETL 설명](etl/README.md)에 있습니다. 시설 정보는 적재 당시의 정적 데이터입니다.

## 4. 웹사이트 실행

프로젝트 루트에서 PowerShell 터미널 **두 개**를 엽니다.

```powershell
# 터미널 A: 백엔드 (계속 켜 둡니다)
npm run dev:backend
```

```powershell
# 터미널 B: 프론트엔드 (계속 켜 둡니다)
npm run dev
```

브라우저에서 `http://localhost:5173`에 접속합니다. API 확인 주소는 `http://localhost:3000/api/health`와 `http://localhost:3000/api/health/db`입니다. 두 주소가 정상 응답하면 웹 화면을 새로고침합니다.

## 5. 커뮤니티 시연

일반 브라우저 창에서 계정 A를 가입·로그인하고 커뮤니티와 게시글을 만듭니다. 시크릿 창에서 같은 주소를 열어 계정 B를 가입·로그인한 뒤 해당 글에 댓글을 답니다. 일반 창을 새로고침하면 A도 댓글을 볼 수 있습니다. 두 창은 같은 로컬 MySQL을 사용합니다.

## 6. 검증 및 종료

```powershell
npm run build
npm run lint
```

프론트엔드와 백엔드 터미널은 `Ctrl+C`로 종료합니다. MySQL 컨테이너만 중지하려면 `npm run db:down`을 실행합니다. **`docker compose down -v`는 DB 볼륨까지 삭제하므로 시연 데이터 보존 시 사용하지 마세요.**

ZIP에는 소스 코드, `package-lock.json`, 예시 환경변수, SQL 스키마·마이그레이션·시설 시드, 문서가 포함됩니다. `node_modules`, 빌드 결과, 실제 `.env`, Docker 볼륨 및 원본 엑셀은 포함되지 않습니다.
