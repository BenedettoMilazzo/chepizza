import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface ContactPayload {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  privacy: boolean;
  recaptcha_token?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ContactService {
  constructor(private readonly api: ApiService) {}

  send(payload: ContactPayload): Observable<{ to?: string }> {
    return this.api.post<{ to?: string }>('/contact', payload).pipe(map((r) => r.data ?? {}));
  }
}
