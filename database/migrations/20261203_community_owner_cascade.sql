-- 회원 정보가 삭제되면 그 회원이 방장인 커뮤니티도 함께 삭제한다 (2026-12-03 결정, 방장 위임 없음).
-- Community.owner_id: ON DELETE RESTRICT(기본값) -> ON DELETE CASCADE
-- 커뮤니티가 지워지면 기존 규칙대로 가입 정보·게시글·댓글도 함께 지워진다.
-- 방장이 아닌 회원이 삭제되거나 탈퇴해도 커뮤니티는 그대로 남는다. 한 번만 실행한다.
ALTER TABLE Community
  DROP FOREIGN KEY fk_community_owner,
  ADD CONSTRAINT fk_community_owner FOREIGN KEY (owner_id) REFERENCES Member (member_id) ON DELETE CASCADE;
