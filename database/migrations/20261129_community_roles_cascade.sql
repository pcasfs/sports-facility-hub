-- 2026-11-29 커뮤니티 관리자 역할 + 삭제 CASCADE + 가입 필수값 축소
-- community_draft.sql을 이 변경 전에 적용한 DB를 데이터 손실 없이 맞춘다.
-- (새로 만드는 DB는 community_draft.sql에 이미 반영되어 있으므로 실행하지 않는다.)

-- 1. 성별·생년월일을 선택 입력으로 (필수: 아이디, 비밀번호, 이름, 닉네임)
ALTER TABLE Member
    MODIFY gender     ENUM('M', 'F') NULL COMMENT '성별 (선택 입력)',
    MODIFY birth_date DATE           NULL COMMENT '생년월일 (선택 입력)';

-- 2. 커뮤니티 관리자 역할
ALTER TABLE Community_Member
    ADD COLUMN role ENUM('MEMBER', 'ADMIN') NOT NULL DEFAULT 'MEMBER' COMMENT '커뮤니티 내 역할';

-- 3. 삭제 규칙을 CASCADE로 (FK는 지우고 다시 만든다)
ALTER TABLE Comment
    DROP FOREIGN KEY fk_comment_post,
    DROP FOREIGN KEY fk_comment_member;
ALTER TABLE Post
    DROP FOREIGN KEY fk_post_community_member;
ALTER TABLE Community_Member
    DROP FOREIGN KEY fk_cm_member,
    DROP FOREIGN KEY fk_cm_community;
ALTER TABLE Member_favor
    DROP FOREIGN KEY fk_favor_member;

ALTER TABLE Member_favor
    ADD CONSTRAINT fk_favor_member FOREIGN KEY (member_id) REFERENCES Member (member_id) ON DELETE CASCADE;
ALTER TABLE Community_Member
    ADD CONSTRAINT fk_cm_member    FOREIGN KEY (member_id)    REFERENCES Member (member_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_cm_community FOREIGN KEY (community_id) REFERENCES Community (community_id) ON DELETE CASCADE;
ALTER TABLE Post
    ADD CONSTRAINT fk_post_community_member FOREIGN KEY (member_id, community_id)
        REFERENCES Community_Member (member_id, community_id) ON DELETE CASCADE;
ALTER TABLE Comment
    ADD CONSTRAINT fk_comment_post   FOREIGN KEY (post_id)   REFERENCES Post (post_id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES Member (member_id) ON DELETE CASCADE;
