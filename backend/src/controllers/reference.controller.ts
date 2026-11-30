import type { Request, Response } from 'express';
import { findAllExercises, findAllSido, findSigunguBySido } from '../repositories/reference.repository.js';
import { parseId } from '../utils/validation.js';
import { sendData } from './respond.js';

export async function getSido(_request: Request, response: Response): Promise<void> {
  sendData(response, await findAllSido());
}

export async function getSigungu(request: Request, response: Response): Promise<void> {
  sendData(response, await findSigunguBySido(parseId(request.params.sidoCode, '시도')));
}

export async function getExercises(_request: Request, response: Response): Promise<void> {
  sendData(response, await findAllExercises());
}
