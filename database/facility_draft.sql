-- 시설 기능 임시(초안) 스키마
-- ERD 확정 전 개발/테스트용. 시설 테이블 7개만 포함합니다.
-- 선행 조건: community_draft.sql 실행 완료 (sigungu, Exercise_list를 참조)
-- 실행 순서: Facility -> Facility_sport, Facility_apply, Fee_detail, Location, Operating_hours, Closed_day
--
-- ERD와 다른 점 (docs/facility_dev.md "ERD와 다른 점" 참고)
-- 1. Facility.phone: NOT NULL -> NULL. 운동시설의 약 8%(243곳)가 전화번호 없음.
-- 2. Facility_apply: PK를 facility_id 단독(+AUTO_INCREMENT) -> (facility_id, apply_method) 복합키.
--    시설 하나에 신청방법이 여러 개라 1NF로 분리한 테이블이므로 facility_id만으로는 PK가 될 수 없음.
-- 3. Closed_day: PK를 facility_id 단독 -> (facility_id, day_of_week) 복합키, day_of_week NOT NULL.
--    day_of_week: 1=월 2=화 3=수 4=목 5=금 6=토 7=일 8=공휴일
-- 4. 시설 하위 테이블 FK는 ON DELETE CASCADE. 시설이 지워지면 상세정보도 의미가 없기 때문.
-- 5. Facility.amenities(부대시설정보) 추가. 기능 명세의 시설 정보 조회에 부대시설이 있으나 ERD에 컬럼이 없음.
-- 6. Facility.closed_day_note(휴관일 원문) 추가 (2026-12-03). Closed_day에 담을 수 없는 명절·격주 휴관을 화면에 보여주기 위함.
--    검색은 Closed_day로만 하고, 이 컬럼은 표시용이다. 시설의 단일값 속성이므로 Facility 컬럼으로 둔다.

DROP TABLE IF EXISTS Closed_day;
DROP TABLE IF EXISTS Operating_hours;
DROP TABLE IF EXISTS Location;
DROP TABLE IF EXISTS Fee_detail;
DROP TABLE IF EXISTS Facility_apply;
DROP TABLE IF EXISTS Facility_sport;
DROP TABLE IF EXISTS Facility;

-- 시설
CREATE TABLE Facility (
    facility_id     INT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '시설번호',
    facility_name   VARCHAR(100)  NOT NULL COMMENT '시설명',
    phone           VARCHAR(20)   NULL     COMMENT '문의 전화번호',
    image_url       VARCHAR(500)  NULL     COMMENT '시설사진정보(URL)',
    area            DECIMAL(10,2) NULL     COMMENT '면적 (단위 ㎡)',
    capacity        INT UNSIGNED  NULL     COMMENT '수용가능인원수',
    homepage_url    VARCHAR(500)  NULL     COMMENT '홈페이지주소',
    reservation_url VARCHAR(500)  NULL     COMMENT '예약 URL',
    amenities       VARCHAR(300)  NULL     COMMENT '부대시설정보 (쉼표로 구분)',
    closed_day_note VARCHAR(100)  NULL     COMMENT '휴관일 원문 (표시용, 검색은 Closed_day)',
    PRIMARY KEY (facility_id),
    KEY idx_facility_name (facility_name)
) COMMENT = '시설';

-- 시설 종목 (Facility M : N Exercise_list 해소)
CREATE TABLE Facility_sport (
    exercise_id SMALLINT UNSIGNED NOT NULL COMMENT '운동 종목 번호',
    facility_id INT UNSIGNED      NOT NULL COMMENT '시설번호',
    PRIMARY KEY (exercise_id, facility_id),
    KEY idx_facility_sport_facility (facility_id),
    CONSTRAINT fk_fsport_exercise FOREIGN KEY (exercise_id) REFERENCES Exercise_list (exercise_id),
    CONSTRAINT fk_fsport_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE
) COMMENT = '시설 종목';

-- 신청 방법 (시설 1 : N 신청방법, 1NF)
-- apply_method 값: 인터넷, 방문, 전화, 팩스, 이메일, 우편, 공문, 자유이용
CREATE TABLE Facility_apply (
    facility_id  INT UNSIGNED NOT NULL COMMENT '시설번호',
    apply_method VARCHAR(20)  NOT NULL COMMENT '신청방법',
    PRIMARY KEY (facility_id, apply_method),
    CONSTRAINT fk_fapply_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE
) COMMENT = '신청 방법';

-- 사용요금 상세정보 (시설 1 : 1)
-- min_fee: 무료면 0, 요금 미공개면 NULL / max_fee: 무료면 NULL, 요금 미공개면 NULL
CREATE TABLE Fee_detail (
    facility_id       INT UNSIGNED      NOT NULL COMMENT '시설번호',
    base_usage_min    SMALLINT UNSIGNED NULL     COMMENT '사용기준시간 (단위 분)',
    is_paid           BOOLEAN           NOT NULL DEFAULT FALSE COMMENT '유료사용여부',
    min_fee           INT UNSIGNED      NULL     COMMENT '최저요금 (단위 원)',
    max_fee           INT UNSIGNED      NULL     COMMENT '최고요금 (단위 원)',
    overtime_unit_min SMALLINT UNSIGNED NULL     COMMENT '초과사용단위시간 (단위 분)',
    overtime_fee      INT UNSIGNED      NULL     COMMENT '초과사용료 (단위 원)',
    PRIMARY KEY (facility_id),
    CONSTRAINT fk_fee_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE
) COMMENT = '사용요금 상세정보';

-- 위치 (시설 1 : 1, 시군구 1 : N 위치)
CREATE TABLE Location (
    facility_id  INT UNSIGNED  NOT NULL COMMENT '시설번호',
    road_address VARCHAR(200)  NOT NULL COMMENT '도로명주소 (없으면 지번주소)',
    latitude     DECIMAL(10,7) NULL     COMMENT '위도',
    longitude    DECIMAL(10,7) NULL     COMMENT '경도',
    sigungu_code INT           NOT NULL COMMENT '시군구 주소',
    PRIMARY KEY (facility_id),
    KEY idx_location_sigungu (sigungu_code),
    CONSTRAINT fk_location_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_location_sigungu FOREIGN KEY (sigungu_code) REFERENCES sigungu (sigungu_code)
) COMMENT = '위치';

-- 운영시간 (시설 1 : 1)
-- 자정 종료는 '24:00:00'으로 저장 (TIME은 24시 이상도 저장 가능)
CREATE TABLE Operating_hours (
    facility_id        INT UNSIGNED NOT NULL COMMENT '시설번호',
    weekday_start_time TIME         NULL     COMMENT '평일시작',
    weekday_end_time   TIME         NULL     COMMENT '평일종료',
    weekend_start_time TIME         NULL     COMMENT '주말시작',
    weekend_end_time   TIME         NULL     COMMENT '주말종료',
    PRIMARY KEY (facility_id),
    CONSTRAINT fk_hours_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE
) COMMENT = '운영시간';

-- 쉬는날 (시설 1 : N 휴관요일, 1NF)
-- 행이 없으면 연중무휴이거나 매주 반복되는 휴관일 정보가 없는 시설
CREATE TABLE Closed_day (
    facility_id INT UNSIGNED NOT NULL COMMENT '시설번호',
    day_of_week TINYINT      NOT NULL COMMENT '쉬는 요일 1=월 ~ 7=일, 8=공휴일',
    PRIMARY KEY (facility_id, day_of_week),
    CONSTRAINT chk_closed_day_of_week CHECK (day_of_week BETWEEN 1 AND 8),
    CONSTRAINT fk_closed_facility FOREIGN KEY (facility_id) REFERENCES Facility (facility_id)
        ON DELETE CASCADE
) COMMENT = '쉬는날';
