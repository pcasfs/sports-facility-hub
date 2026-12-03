-- 커뮤니티 기능 임시(초안) 스키마
--
-- 삭제 규칙 (ON DELETE CASCADE)
--   커뮤니티 삭제 -> 가입 정보(Community_Member) -> 게시글 -> 댓글이 함께 삭제
--   커뮤니티 탈퇴(Community_Member 삭제) -> 그 회원이 그 커뮤니티에 쓴 게시글과 그 글의 댓글이 함께 삭제
--   게시글 삭제 -> 댓글이 함께 삭제
--   방장이 커뮤니티를 탈퇴하면 -> 백엔드가 커뮤니티를 삭제 (방장 위임 없음)
--   회원 삭제 -> 관심 종목·가입 정보, 그 회원의 게시글과 그 글의 댓글, 그 회원이 쓴 댓글,
--              그 회원이 방장인 커뮤니티(와 그 안의 가입 정보·게시글·댓글)가 함께 삭제
--   방장이 아닌 회원이 삭제·탈퇴해도 커뮤니티는 유지
-- ERD 확정 전 개발/테스트용. 커뮤니티와 그 FK 의존 테이블만 포함합니다.
-- 실행 순서: 지역(sido, sigungu) -> Exercise_list -> Member -> Member_favor
--           -> Community -> Community_Member -> Post -> Comment

-- 시설 테이블(facility_draft.sql)이 sigungu·Exercise_list를 참조하므로 먼저 지운다.
-- 이 파일을 다시 실행했다면 facility_draft.sql과 시설 데이터도 다시 넣어야 한다.
DROP TABLE IF EXISTS Closed_day;
DROP TABLE IF EXISTS Operating_hours;
DROP TABLE IF EXISTS Location;
DROP TABLE IF EXISTS Fee_detail;
DROP TABLE IF EXISTS Facility_apply;
DROP TABLE IF EXISTS Facility_sport;
DROP TABLE IF EXISTS Facility;

DROP TABLE IF EXISTS Comment;
DROP TABLE IF EXISTS Post;
DROP TABLE IF EXISTS Community_Member;
DROP TABLE IF EXISTS Community;
DROP TABLE IF EXISTS Member_favor;
DROP TABLE IF EXISTS Member;
DROP TABLE IF EXISTS Exercise_list;
DROP TABLE IF EXISTS sigungu;
DROP TABLE IF EXISTS sido;

-- 시도
CREATE TABLE sido (
    sido_code TINYINT     NOT NULL COMMENT '시도 코드',
    sido_name VARCHAR(20) NOT NULL COMMENT '시도 이름',
    PRIMARY KEY (sido_code)
) COMMENT = '시도';

-- 시군구
CREATE TABLE sigungu (
    sigungu_code INT         NOT NULL COMMENT '시군구 코드',
    sigungu_name VARCHAR(20) NOT NULL COMMENT '시군구 이름',
    sido_code    TINYINT     NOT NULL COMMENT '시도 코드',
    PRIMARY KEY (sigungu_code),
    CONSTRAINT fk_sigungu_sido FOREIGN KEY (sido_code) REFERENCES sido (sido_code)
) COMMENT = '시군구';

-- 운동 종목
CREATE TABLE Exercise_list (
    exercise_id   SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '운동 종목 번호',
    exercise_name VARCHAR(20)       NOT NULL COMMENT '운동 이름',
    PRIMARY KEY (exercise_id),
    UNIQUE KEY uk_exercise_name (exercise_name)
) COMMENT = '운동 종목';

-- 회원
CREATE TABLE Member (
    member_id      INT UNSIGNED    NOT NULL AUTO_INCREMENT COMMENT '회원 번호',
    id             VARCHAR(20)     NOT NULL COMMENT '아이디',
    password       VARCHAR(255)    NOT NULL COMMENT '비밀번호',
    nickname       VARCHAR(20)     NOT NULL COMMENT '닉네임',
    detail_address VARCHAR(200)    NULL     COMMENT '거주지',
    gender         ENUM('M', 'F')  NULL     COMMENT '성별 (선택 입력)',
    birth_date     DATE            NULL     COMMENT '생년월일 (선택 입력)',
    name           VARCHAR(50)     NOT NULL COMMENT '이름',
    sigungu_code   INT             NULL     COMMENT '시군구 주소 (선택 입력)',
    PRIMARY KEY (member_id),
    UNIQUE KEY uk_member_id (id),
    UNIQUE KEY uk_member_nickname (nickname),
    CONSTRAINT fk_member_sigungu FOREIGN KEY (sigungu_code) REFERENCES sigungu (sigungu_code)
) COMMENT = '회원';

-- 회원 관심 운동 (Member M : N Exercise_list 해소)
-- 복합 PK라서 같은 회원이 같은 종목을 두 번 등록할 수 없습니다.
CREATE TABLE Member_favor (
    member_id   INT UNSIGNED      NOT NULL COMMENT '회원 번호',
    exercise_id SMALLINT UNSIGNED NOT NULL COMMENT '운동 종목 번호',
    PRIMARY KEY (member_id, exercise_id),
    CONSTRAINT fk_favor_member   FOREIGN KEY (member_id)   REFERENCES Member (member_id) ON DELETE CASCADE,
    CONSTRAINT fk_favor_exercise FOREIGN KEY (exercise_id) REFERENCES Exercise_list (exercise_id)
) COMMENT = '회원 관심 운동';

-- 커뮤니티 (운동 종목 1 : N 커뮤니티, 회원(방장) 1 : N 커뮤니티)
-- owner_id는 Community_Member가 아니라 Member를 참조합니다.
-- Community_Member를 참조하면 두 테이블이 서로를 먼저 요구해 INSERT 순서가 막히기 때문입니다.
-- 방장의 Community_Member 행은 커뮤니티 생성과 같은 트랜잭션에서 함께 넣습니다.
CREATE TABLE Community (
    community_id   INT UNSIGNED      NOT NULL AUTO_INCREMENT COMMENT '커뮤니티 번호',
    community_name VARCHAR(20)       NOT NULL COMMENT '커뮤니티 이름',
    description    VARCHAR(500)      NULL     COMMENT '소개글',
    created_at     DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성일',
    exercise_id    SMALLINT UNSIGNED NOT NULL COMMENT '운동 종목',
    owner_id       INT UNSIGNED      NOT NULL COMMENT '방장 회원 번호',
    sigungu_code   INT               NULL     COMMENT '활동 지역 (기존 커뮤니티는 미설정)',
    PRIMARY KEY (community_id),
    UNIQUE KEY uk_community_name (community_name),
    KEY idx_community_sigungu (sigungu_code),
    CONSTRAINT fk_community_exercise FOREIGN KEY (exercise_id) REFERENCES Exercise_list (exercise_id),
    CONSTRAINT fk_community_owner    FOREIGN KEY (owner_id)    REFERENCES Member (member_id) ON DELETE CASCADE,
    CONSTRAINT fk_community_sigungu  FOREIGN KEY (sigungu_code) REFERENCES sigungu (sigungu_code)
) COMMENT = '커뮤니티';

-- 커뮤니티 회원 (Community M : N Member 해소)
-- role: 커뮤니티 관리자(ADMIN)는 방장이 승격시킨다. 방장 자신은 Community.owner_id로 구분한다.
CREATE TABLE Community_Member (
    member_id    INT UNSIGNED            NOT NULL COMMENT '회원 번호',
    community_id INT UNSIGNED            NOT NULL COMMENT '커뮤니티 번호',
    role         ENUM('MEMBER', 'ADMIN') NOT NULL DEFAULT 'MEMBER' COMMENT '커뮤니티 내 역할',
    PRIMARY KEY (member_id, community_id),
    CONSTRAINT fk_cm_member    FOREIGN KEY (member_id)    REFERENCES Member (member_id) ON DELETE CASCADE,
    CONSTRAINT fk_cm_community FOREIGN KEY (community_id) REFERENCES Community (community_id) ON DELETE CASCADE
) COMMENT = '커뮤니티 회원';

-- 게시글 (커뮤니티 회원 1 : N 게시글)
-- 커뮤니티 회원 PK(member_id, community_id)를 복합 FK로 참조 -> 가입한 회원만 글 작성 가능
CREATE TABLE Post (
    post_id      INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '게시글 번호',
    title        VARCHAR(100) NOT NULL COMMENT '제목',
    content      TEXT         NOT NULL COMMENT '내용',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '작성일',
    member_id    INT UNSIGNED NOT NULL COMMENT '회원 번호',
    community_id INT UNSIGNED NOT NULL COMMENT '커뮤니티 번호',
    PRIMARY KEY (post_id),
    KEY idx_post_community_created (community_id, created_at),
    CONSTRAINT fk_post_community_member FOREIGN KEY (member_id, community_id)
        REFERENCES Community_Member (member_id, community_id) ON DELETE CASCADE
) COMMENT = '게시글';

-- 댓글 (게시글 1 : N 댓글, 회원 1 : N 댓글)
CREATE TABLE Comment (
    comment_id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '댓글 번호',
    content    VARCHAR(255) NOT NULL COMMENT '내용',
    post_id    INT UNSIGNED NOT NULL COMMENT '게시글',
    member_id  INT UNSIGNED NOT NULL COMMENT '작성자',
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '작성일',
    PRIMARY KEY (comment_id),
    CONSTRAINT fk_comment_post   FOREIGN KEY (post_id)   REFERENCES Post (post_id) ON DELETE CASCADE,
    CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES Member (member_id) ON DELETE CASCADE
) COMMENT = '댓글';
