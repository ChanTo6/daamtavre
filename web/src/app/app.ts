import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from './core/services/auth';
import { NotificationService } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  standalone: false,
  styleUrl: './app.css'
})
export class App implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly notifService = inject(NotificationService);
  readonly themeService = inject(ThemeService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly currentUser = this.authService.currentUser;

  menuOpen = signal(false);
  notifPanelOpen = signal(false);
  searchQuery = '';

  constructor() {
    effect(() => {
      if (this.isAuthenticated()) {
        this.notifService.load();
      } else {
        this.notifService.pendingItems.set([]);
      }
    });
  }

  ngOnInit(): void {
    this.themeService.init();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.menuOpen.set(false);
      this.notifPanelOpen.set(false);
    });
  }

  toggleMenu(): void { this.menuOpen.update((v) => !v); }
  toggleTheme(): void { this.themeService.toggle(); }
  toggleNotifPanel(): void {
    this.notifPanelOpen.update((v) => !v);
    if (this.notifPanelOpen()) this.notifService.markSeen();
  }
  closeNotifPanel(): void { this.notifPanelOpen.set(false); }

  onSearch(): void {
    const q = this.searchQuery.trim();
    if (q) {
      this.router.navigate(['/search'], { queryParams: { q } });
      this.searchQuery = '';
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigateByUrl('/auth/login');
  }
}
