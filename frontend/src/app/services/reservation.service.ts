import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface ReservationPayload {
  name: string;
  email?: string | null;
  phone: string;
  date: string;
  time: string;
  guests: number;
  notes?: string | null;
  table_id: number;
  privacy: boolean;
  recaptcha_token?: string | null;
}

export interface ReservationDto {
  id: number;
  name: string;
  email?: string | null;
  phone: string;
  date: string;
  time: string;
  slot_label?: string;
  guests: number;
  notes?: string | null;
  admin_notes?: string | null;
  status: string;
  table_id?: number | null;
  table?: { id: number; number: number; label?: string | null; seats?: number } | null;
  created_at?: string;
}

export interface FloorPlanTable {
  id: number;
  number: number;
  label?: string | null;
  seats: number;
  pos_x: number;
  pos_y: number;
  available?: boolean;
}

export interface FloorPlanSlot {
  value: string;
  label: string;
}

export interface FloorPlanDto {
  floor_plan_url: string | null;
  tables: FloorPlanTable[];
  slots?: FloorPlanSlot[];
  date?: string | null;
  time?: string | null;
  booked_table_ids?: number[];
}

@Injectable({ providedIn: 'root' })
export class ReservationService {
  constructor(private readonly api: ApiService) {}

  getFloorPlan(params?: { date?: string; time?: string }): Observable<FloorPlanDto> {
    return this.api
      .get<FloorPlanDto>('/floor-plan', params)
      .pipe(map((r) => r.data));
  }

  create(payload: ReservationPayload): Observable<ReservationDto> {
    return this.api.post<ReservationDto>('/reservations', payload).pipe(map((r) => r.data));
  }
}
