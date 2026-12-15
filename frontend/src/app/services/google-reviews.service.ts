import { Injectable } from '@angular/core';
import { Observable, map, shareReplay } from 'rxjs';
import { ApiService } from './api.service';

export interface GoogleReviewItem {
  name: string;
  text: string;
  rating: number;
  rating_exact?: number;
  photo?: string | null;
  author_url?: string | null;
  relative_time?: string | null;
  publish_time?: string | null;
}

export interface GoogleReviewsPayload {
  enabled: boolean;
  source: string;
  place_id: string | null;
  name: string | null;
  rating: number | null;
  user_ratings_total: number | null;
  maps_url: string | null;
  reviews: GoogleReviewItem[];
  error: string | null;
}

@Injectable({ providedIn: 'root' })
export class GoogleReviewsService {
  private cached$?: Observable<GoogleReviewsPayload>;

  constructor(private readonly api: ApiService) {}

  get(force = false): Observable<GoogleReviewsPayload> {
    if (!this.cached$ || force) {
      this.cached$ = this.api.get<GoogleReviewsPayload>('/google/reviews').pipe(
        map((r) => r.data),
        shareReplay(1)
      );
    }
    return this.cached$;
  }
}
