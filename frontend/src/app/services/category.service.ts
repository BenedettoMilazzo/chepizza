import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';
import { Category } from '../models';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  constructor(private readonly api: ApiService) {}

  list(): Observable<Category[]> {
    return this.api.get<Category[]>('/categories').pipe(map((res) => res.data ?? []));
  }
}
