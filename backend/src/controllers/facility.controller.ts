import type { Request, Response } from 'express';
import { countFacilities } from '../repositories/facility.repository.js';
import { getFacility, listFacilities } from '../services/facility.service.js';
import { parseId } from '../utils/validation.js';
import { sendData } from './respond.js';

export async function getFacilities(request: Request, response: Response): Promise<void> {
  sendData(response, await listFacilities(request.query));
}

export async function getFacilityDetail(request: Request, response: Response): Promise<void> {
  sendData(response, await getFacility(parseId(request.params.facilityId, '시설 번호')));
}

export async function getFacilityStats(_request: Request, response: Response): Promise<void> {
  sendData(response, await countFacilities());
}
