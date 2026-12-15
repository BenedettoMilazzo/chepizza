import { Injectable } from '@angular/core';
import { IndividualConfig, ToastrService } from 'ngx-toastr';
import Swal, { SweetAlertIcon, SweetAlertResult } from 'sweetalert2';

type ToastOpts = Partial<IndividualConfig>;

@Injectable({ providedIn: 'root' })
export class NotifyService {
  constructor(private readonly toastr: ToastrService) {}

  success(message: string, title = 'Fatto', opts?: ToastOpts): void {
    this.toastr.success(message, title, opts);
  }

  error(message: string, title = 'Errore', opts?: ToastOpts): void {
    this.toastr.error(message, title, opts);
  }

  info(message: string, title = 'Info', opts?: ToastOpts): void {
    this.toastr.info(message, title, opts);
  }

  warning(message: string, title = 'Attenzione', opts?: ToastOpts): void {
    this.toastr.warning(message, title, opts);
  }

  /** Confirm dialog (SweetAlert2). Returns true if the user confirms. */
  confirm(options: {
    title?: string;
    text?: string;
    confirmText?: string;
    cancelText?: string;
    icon?: SweetAlertIcon;
    danger?: boolean;
  }): Promise<boolean> {
    return Swal.fire({
      title: options.title || 'Confermi?',
      text: options.text || '',
      icon: options.icon || (options.danger ? 'warning' : 'question'),
      showCancelButton: true,
      confirmButtonText: options.confirmText || 'Conferma',
      cancelButtonText: options.cancelText || 'Annulla',
      reverseButtons: true,
      focusCancel: true,
      buttonsStyling: false,
      customClass: {
        popup: 'cp-swal',
        confirmButton: options.danger ? 'btn btn-danger mx-1' : 'btn btn-primary mx-1',
        cancelButton: 'btn btn-outline-secondary mx-1',
        actions: 'cp-swal__actions',
      },
    }).then((result: SweetAlertResult) => !!result.isConfirmed);
  }

  alert(options: {
    title?: string;
    text?: string;
    icon?: SweetAlertIcon;
    confirmText?: string;
  }): Promise<void> {
    return Swal.fire({
      title: options.title || 'Avviso',
      text: options.text || '',
      icon: options.icon || 'info',
      confirmButtonText: options.confirmText || 'OK',
      buttonsStyling: false,
      customClass: {
        popup: 'cp-swal',
        confirmButton: 'btn btn-primary',
      },
    }).then(() => undefined);
  }
}
