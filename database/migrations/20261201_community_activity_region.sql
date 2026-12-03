-- 기존 커뮤니티는 지역 미설정(NULL)으로 보존한다. 한 번만 실행한다.
ALTER TABLE Community
  ADD COLUMN sigungu_code INT NULL COMMENT '활동 지역 (시군구)',
  ADD INDEX idx_community_sigungu (sigungu_code),
  ADD CONSTRAINT fk_community_sigungu FOREIGN KEY (sigungu_code) REFERENCES sigungu (sigungu_code);
