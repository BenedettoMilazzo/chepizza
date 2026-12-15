import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { NewsletterSubscribePayload, NewsletterSubscribeResult } from '../models';

@Injectable({ providedIn: 'root' })
export class NewsletterService {
  constructor(private readonly api: ApiService) {}

  subscribe(payload: NewsletterSubscribePayload): Observable<NewsletterSubscribeResult> {
    return this.api
      .post<NewsletterSubscribeResult>('/newsletter/subscribe', payload)
      .pipe(map((r) => r.data));
  }
}
