// 백엔드 응답 형태 (backend/src/repositories 참고)

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Exercise {
  exerciseId: number;
  exerciseName: string;
}

export interface Sido {
  sidoCode: number;
  sidoName: string;
}

export interface Sigungu {
  sigunguCode: number;
  sigunguName: string;
  sidoCode: number;
}

export interface MemberProfile {
  memberId: number;
  loginId: string;
  nickname: string;
  name: string;
  gender: 'M' | 'F' | null;
  birthDate: string | null;
  sidoCode: number | null;
  sidoName: string | null;
  sigunguCode: number | null;
  sigunguName: string | null;
  detailAddress: string | null;
  favorExercises: Exercise[];
}

export interface CommunitySummary {
  communityId: number;
  communityName: string;
  description: string | null;
  createdAt: string;
  exerciseId: number;
  exerciseName: string;
  memberCount: number;
  sigunguCode: number | null;
  sigunguName: string | null;
  sidoCode: number | null;
  sidoName: string | null;
}

export interface CommunityDetail extends CommunitySummary {
  ownerId: number;
  ownerNickname: string;
  isMember: boolean;
  isOwner: boolean;
  // 방장 또는 관리자: 게시글·댓글 삭제 가능
  isManager: boolean;
  // 탈퇴하면 함께 삭제될 내 게시글 수
  myPostCount: number;
}

export type CommunityRole = 'MEMBER' | 'ADMIN';

export interface CommunityMember {
  memberId: number;
  nickname: string;
  role: CommunityRole;
  isOwner: boolean;
}

export interface PostSummary {
  postId: number;
  title: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
  commentCount: number;
}

export interface CommentItem {
  commentId: number;
  content: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
}

export interface PostDetail {
  postId: number;
  communityId: number;
  communityName: string;
  title: string;
  content: string;
  createdAt: string;
  authorId: number;
  authorNickname: string;
  // 로그인한 사람이 이 커뮤니티의 방장·관리자인지 (다른 사람의 글·댓글 삭제 가능)
  canManage: boolean;
  comments: CommentItem[];
}

export interface LoginResult {
  accessToken: string;
  member: { memberId: number; loginId: string; nickname: string };
}

// 시설 (backend/src/repositories/facility.repository.ts 참고)
// 시각은 'HH:MM:SS' 문자열이며 자정 종료는 '24:00:00'이다.
// closedDays: 1=월 ~ 7=일, 8=공휴일

export interface FacilitySummary {
  facilityId: number;
  facilityName: string;
  sidoName: string;
  sigunguName: string;
  roadAddress: string;
  isPaid: boolean;
  minFee: number | null;
  maxFee: number | null;
  weekdayStartTime: string | null;
  weekdayEndTime: string | null;
  weekendStartTime: string | null;
  weekendEndTime: string | null;
  sports: string[];
  closedDays: number[];
  onlineReservation: boolean;
}

export interface FacilityDetail {
  facilityId: number;
  facilityName: string;
  phone: string | null;
  imageUrl: string | null;
  area: number | null;
  capacity: number | null;
  homepageUrl: string | null;
  reservationUrl: string | null;
  amenities: string | null;
  closedDayNote: string | null;
  roadAddress: string;
  latitude: number | null;
  longitude: number | null;
  sigunguCode: number;
  sigunguName: string;
  sidoCode: number;
  sidoName: string;
  isPaid: boolean;
  baseUsageMin: number | null;
  minFee: number | null;
  maxFee: number | null;
  overtimeUnitMin: number | null;
  overtimeFee: number | null;
  weekdayStartTime: string | null;
  weekdayEndTime: string | null;
  weekendStartTime: string | null;
  weekendEndTime: string | null;
  sports: Exercise[];
  applyMethods: string[];
  closedDays: number[];
  reservation: { online: boolean; url: string | null; guide: string };
}

export interface FacilityStats {
  total: number;
  bySido: { sidoCode: number; sidoName: string; count: number }[];
  bySport: { exerciseId: number; exerciseName: string; count: number }[];
  noSport: number;
}
