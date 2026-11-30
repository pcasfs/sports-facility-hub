import { Router } from 'express';
import { getExercises, getSido, getSigungu } from '../controllers/reference.controller.js';

// 비회원도 쓰는 기초 데이터 (회원가입 거주지 선택, 운동 종목 선택)
export const referenceRouter = Router();

referenceRouter.get('/regions/sido', getSido);
referenceRouter.get('/regions/sido/:sidoCode/sigungu', getSigungu);
referenceRouter.get('/exercises', getExercises);
