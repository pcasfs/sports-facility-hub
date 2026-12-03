-- 휴관일 원문 컬럼 추가. 기존 시설은 NULL로 두고, ETL을 다시 실행해 facility_seed.sql을 적재하면 채워진다. 한 번만 실행한다.
ALTER TABLE Facility
  ADD COLUMN closed_day_note VARCHAR(100) NULL COMMENT '휴관일 원문 (표시용, 검색은 Closed_day)' AFTER amenities;
