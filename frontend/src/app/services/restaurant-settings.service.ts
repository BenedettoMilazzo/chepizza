import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map, shareReplay, tap } from 'rxjs';
import { ApiService } from './api.service';
import { RestaurantSettingsPayload } from '../models';

@Injectable({ providedIn: 'root' })
export class RestaurantSettingsService {
  private readonly settingsSubject = new BehaviorSubject<RestaurantSettingsPayload | null>(null);
  readonly settings$ = this.settingsSubject.asObservable();

  private cached$?: Observable<RestaurantSettingsPayload>;

  constructor(private readonly api: ApiService) {}

  get(): Observable<RestaurantSettingsPayload> {
    if (!this.cached$) {
      this.cached$ = this.api.get<RestaurantSettingsPayload>('/settings').pipe(
        map((res) => res.data),
        tap((data) => this.settingsSubject.next(data)),
        shareReplay(1)
      );
    }
    return this.cached$;
  }

  get snapshot(): RestaurantSettingsPayload | null {
    return this.settingsSubject.value;
  }

  /** Clear cache so next get() refetches (e.g. after admin CMS save). */
  invalidate(): void {
    this.cached$ = undefined;
    this.settingsSubject.next(null);
  }
}
