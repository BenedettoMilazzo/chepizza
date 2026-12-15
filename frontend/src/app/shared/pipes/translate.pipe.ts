import { Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../../services/language.service';

@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  constructor(private readonly i18n: LanguageService) {}

  transform(key: string, fallback?: string): string {
    return this.i18n.t(key, fallback);
  }
}
