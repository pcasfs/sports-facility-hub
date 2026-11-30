import { Router } from 'express';
import { getFacilities, getFacilityDetail, getFacilityStats } from '../controllers/facility.controller.js';

// 시설 검색·조회는 비회원도 가능
export const facilityRouter = Router();

facilityRouter.get('/', getFacilities);
// '/:facilityId'보다 먼저 등록해야 'stats'가 시설 번호로 해석되지 않는다.
facilityRouter.get('/stats', getFacilityStats);
facilityRouter.get('/:facilityId', getFacilityDetail);
