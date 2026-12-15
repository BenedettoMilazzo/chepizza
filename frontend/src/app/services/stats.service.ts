import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { RoleStatsPayload } from '../models/stats.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class StatsService {
  constructor(private readonly api: ApiService) {}

  getMine(params?: { from?: string; to?: string }): Observable<RoleStatsPayload> {
    return this.api.get<RoleStatsPayload>('/stats', params).pipe(map((r) => r.data));
  }
}
