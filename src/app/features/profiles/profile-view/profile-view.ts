import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProfilesService } from '../../../core/services/profiles.service';
import { ProfileDto } from '../../../core/models/profile-models';
import { PROJECT_TYPE_LABELS } from '../../../core/models/project-models';
import { toStarRating } from '../../../shared/utils/star-rating';

@Component({
  selector: 'app-profile-view',
  standalone: false,
  templateUrl: './profile-view.html',
  styleUrl: './profile-view.css',
})
export class ProfileView implements OnInit {
  private route = inject(ActivatedRoute);
  private profilesService = inject(ProfilesService);

  profile = signal<ProfileDto | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  publishedPct = computed(() => {
    const p = this.profile();
    const owned = p?.stats?.projectsOwned ?? 0;
    const pub = p?.stats?.projectsPublished ?? 0;
    return owned > 0 ? Math.round((pub / owned) * 100) : 0;
  });

  projectTypeLabels = PROJECT_TYPE_LABELS;

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) this.load(id);
    });
  }

  load(userId: string): void {
    this.loading.set(true);
    this.profilesService.getProfile(userId).subscribe({
      next: (p) => { this.profile.set(p); this.loading.set(false); },
      error: () => { this.error.set('Profile not found.'); this.loading.set(false); },
    });
  }

  stars(rating: number): { filled: boolean }[] {
    return toStarRating(rating);
  }
}
