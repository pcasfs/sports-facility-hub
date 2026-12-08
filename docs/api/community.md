# 커뮤니티 API

기본 주소: `http://localhost:3000/api`

## 공통 규칙

- 요청 본문은 JSON(`Content-Type: application/json`)입니다.
- 성공 응답은 `{ "status": "ok", "data": ... }` 형식입니다. 돌려줄 값이 없으면 `204 No Content`입니다.
- 실패 응답은 `{ "status": "error", "message": "..." }` 형식이며, `message`는 화면에 그대로 보여줄 수 있는 문장입니다.
- 로그인이 필요한 API는 `Authorization: Bearer <accessToken>` 헤더가 있어야 합니다.
- 시각은 한국 시간 `"YYYY-MM-DD HH:MM:SS"` 문자열, 날짜는 `"YYYY-MM-DD"` 문자열입니다.
- 목록은 한 페이지에 20개씩이며 `?page=1`처럼 페이지를 지정합니다. 응답은 `{ items, page, pageSize, total, totalPages }`입니다.

| 상태 코드 | 뜻 |
| --- | --- |
| 400 | 입력값이 규칙에 맞지 않음 |
| 401 | 로그인 필요, 토큰 만료·위조, 로그인 실패 |
| 403 | 권한 없음 (방장·작성자가 아님, 커뮤니티 미가입) |
| 404 | 대상이 없음 |
| 409 | 중복(아이디·닉네임·커뮤니티 이름, 이미 가입) |
| 503 | DB에 연결할 수 없음 |

인증 열: **공개**는 비회원도 가능, **로그인**은 토큰 필요, **선택**은 토큰이 있으면 로그인 기준 정보(`isMember`, `isOwner`, `isManager`, `canManage`)를 함께 돌려줍니다.

커뮤니티 역할: **방장**은 `Community.owner_id`, **관리자**는 `Community_Member.role = 'ADMIN'`(방장이 승격), 나머지는 일반 회원(`MEMBER`)입니다. 방장과 관리자를 합쳐 "관리 권한"이라 부르며, 관리 권한이 있으면 커뮤니티 안의 모든 게시글·댓글을 삭제할 수 있습니다.

## 기초 데이터

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| GET | `/regions/sido` | 공개 | 시도 목록 `[{ sidoCode, sidoName }]` |
| GET | `/regions/sido/:sidoCode/sigungu` | 공개 | 시군구 목록 `[{ sigunguCode, sigunguName, sidoCode }]` |
| GET | `/exercises` | 공개 | 운동 종목 목록 `[{ exerciseId, exerciseName }]` |

## 회원가입·로그인

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| POST | `/auth/signup` | 공개 | 회원가입 → `201 { memberId }` |
| POST | `/auth/login` | 공개 | 로그인 → `{ accessToken, member: { memberId, loginId, nickname } }` |
| GET | `/auth/login-id-availability?loginId=` | 공개 | 아이디 사용 가능 여부 `{ available }` |
| GET | `/auth/nickname-availability?nickname=` | 공개 | 닉네임 사용 가능 여부 `{ available }` |

회원가입 본문:

```json
{
  "loginId": "tester1",
  "password": "abcd1234",
  "nickname": "테스터",
  "name": "홍길동",
  "gender": "M",
  "birthDate": "2000-01-01",
  "sigunguCode": 11680,
  "detailAddress": "역삼동",
  "favorExerciseIds": [1, 3]
}
```

| 필드 | 필수 | 규칙 |
| --- | --- | --- |
| `loginId` | 필수 | 영문 소문자·숫자 4~20자, 중복 불가 |
| `password` | 필수 | 8~64자, 영문과 숫자 포함 |
| `nickname` | 필수 | 2~20자, 중복 불가 |
| `name` | 필수 | 50자 이하 |
| `gender` | 선택 | `"M"` 또는 `"F"`. 생략하거나 `null`이면 입력 안 함 |
| `birthDate` | 선택 | `YYYY-MM-DD`, 1900-01-01 ~ 오늘. 생략하거나 `null`이면 입력 안 함 |
| `sigunguCode` | 선택 | 존재하는 시군구 코드 |
| `detailAddress` | 선택 | 200자 이하, `sigunguCode`가 있을 때만 |
| `favorExerciseIds` | 선택 | 존재하는 운동 종목 번호 배열 |

로그인에 실패하면 아이디와 비밀번호 중 무엇이 틀렸는지 구분하지 않고 `401 "아이디 또는 비밀번호가 올바르지 않습니다."`를 돌려줍니다.

## 내 정보

모두 **로그인** 필요.

| 메서드 | 경로 | 본문 | 설명 |
| --- | --- | --- | --- |
| GET | `/members/me` | | 내 정보 (거주지 이름, `favorExercises` 포함) |
| PATCH | `/members/me/nickname` | `{ nickname }` | 닉네임 변경 → 204 |
| PATCH | `/members/me/password` | `{ currentPassword, newPassword }` | 비밀번호 변경 → 204. 현재 비밀번호가 틀리면 400 |
| PATCH | `/members/me/address` | `{ sigunguCode, detailAddress }` | 거주지 변경 → 204. 둘 다 `null`이면 거주지 삭제 |
| PUT | `/members/me/favors` | `{ exerciseIds: [1, 3] }` | 관심 종목을 통째로 바꿈 → 바뀐 목록 |
| GET | `/members/me/communities` | | 내가 가입한 커뮤니티 목록 |

## 커뮤니티

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| GET | `/communities?page=&sidoCode=&sigunguCode=&exerciseId=&q=&sort=` | 공개 | 목록. 활동 지역의 시도·시군구로 필터링하며, `q`는 이름 일부 검색, `sort`는 `latest`(기본) 또는 `members`. 지역을 생략하면 전국(지역 미설정 커뮤니티 포함) |
| GET | `/communities/recommended` | 선택 | 홈 추천 최대 5개. 로그인 시 거주 시군구 → 시도 → 관심 종목 → 가입 회원 수 순, 비로그인 시 전국 인기순 |
| POST | `/communities` | 로그인 | 생성 → `201 { communityId }`. 만든 회원이 방장이 되고 자동 가입 |
| GET | `/communities/:communityId` | 선택 | 상세 (`ownerNickname`, `memberCount`, `isMember`, `isOwner`, `isManager`, `myPostCount`). `myPostCount`는 탈퇴하면 함께 삭제될 내 글 수 |
| PATCH | `/communities/:communityId` | 로그인(방장) | 수정 → 204 |
| DELETE | `/communities/:communityId` | 로그인(방장) | 삭제 → 204. 게시글·댓글·가입 정보도 함께 삭제(CASCADE) |
| GET | `/communities/:communityId/members` | 공개 | 회원 목록 `[{ memberId, nickname, role, isOwner }]`. `role`은 `MEMBER` 또는 `ADMIN` |
| POST | `/communities/:communityId/members` | 로그인 | 가입 → 204. 이미 가입했으면 409 |
| DELETE | `/communities/:communityId/members/me` | 로그인 | 탈퇴 → 204. 이 커뮤니티에 쓴 글과 그 댓글도 함께 삭제(CASCADE). 방장이 탈퇴하면 커뮤니티가 삭제됨(가입 정보·게시글·댓글 모두, 방장 위임 없음) |
| PATCH | `/communities/:communityId/members/:memberId` | 로그인(방장) | 역할 변경 `{ "role": "ADMIN" \| "MEMBER" }` → 204. 방장 본인이면 400, 미가입 회원이면 404 |

생성·수정 본문:

```json
{ "communityName": "강남 풋살", "exerciseId": 2, "sigunguCode": 11680, "description": "주말마다 모여요" }
```

`communityName`은 20자 이하이며 중복 불가, `sigunguCode`는 활동 지역으로 존재하는 시군구 코드가 필수입니다. `description`은 선택이고 500자 이하입니다. 수정할 때도 모든 필드를 보냅니다. 목록·상세 응답에는 `sigunguCode`, `sigunguName`, `sidoCode`, `sidoName`이 포함됩니다. 이전에 만든 커뮤니티는 지역을 지정할 때까지 이 값이 `null`입니다.

## 게시글

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| GET | `/communities/:communityId/posts?page=&q=` | 공개 | 목록 (최신순, `commentCount` 포함). `q`는 제목·내용 검색 |
| POST | `/communities/:communityId/posts` | 로그인(가입 회원) | 작성 → `201 { postId }`. 미가입이면 403 |
| GET | `/posts/:postId` | 선택 | 상세 (`comments` 포함, 오래된 순). `canManage`: 보는 사람이 이 커뮤니티의 방장·관리자인지 |
| PATCH | `/posts/:postId` | 로그인(작성자) | 수정 → 204 |
| DELETE | `/posts/:postId` | 로그인(작성자 또는 방장·관리자) | 삭제 → 204. 댓글도 함께 삭제(CASCADE) |

작성·수정 본문: `{ "title": "...", "content": "..." }`. 제목은 100자 이하, 내용은 10000자 이하이며 공백만 입력할 수 없습니다.

## 댓글

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| POST | `/posts/:postId/comments` | 로그인 | 작성 → `201 { commentId }`. 커뮤니티 가입 여부와 관계없음 |
| PATCH | `/comments/:commentId` | 로그인(작성자) | 수정 → 204 |
| DELETE | `/comments/:commentId` | 로그인(작성자 또는 방장·관리자) | 삭제 → 204 |

본문: `{ "content": "..." }`. 255자 이하이며 공백만 입력할 수 없습니다.
