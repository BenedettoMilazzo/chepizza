import { Component, HostListener, OnInit } from '@angular/core';

const COLLAPSE_KEY = 'che_pizza_admin_sidebar_collapsed';

@Component({
  selector: 'app-admin-shell',
  templateUrl: './admin-shell.component.html',
  styleUrls: ['./admin-shell.component.scss'],
})
export class AdminShellComponent implements OnInit {
  /** Mobile drawer open */
  sidebarOpen = false;
  /** Desktop icon-only mode */
  sidebarCollapsed = false;
  readonly year = new Date().getFullYear();

  ngOnInit(): void {
    try {
      this.sidebarCollapsed = localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      this.sidebarCollapsed = false;
    }
  }

  toggleSidebar(): void {
    if (this.isDesktop()) {
      this.sidebarCollapsed = !this.sidebarCollapsed;
      try {
        localStorage.setItem(COLLAPSE_KEY, this.sidebarCollapsed ? '1' : '0');
      } catch {
        /* ignore */
      }
    } else {
      this.sidebarOpen = !this.sidebarOpen;
    }
  }

  closeSidebar(): void {
    this.sidebarOpen = false;
  }

  private isDesktop(): boolean {
    return typeof window !== 'undefined' && window.innerWidth >= 992;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.isDesktop()) {
      this.sidebarOpen = false;
    }
  }
}
