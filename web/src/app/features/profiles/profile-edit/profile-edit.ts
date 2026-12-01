import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ProfilesService } from '../../../core/services/profiles.service';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast.service';
import { ProfileDto } from '../../../core/models/profile-models';

@Component({
  selector: 'app-profile-edit',
  standalone: false,
  templateUrl: './profile-edit.html',
  styleUrl: './profile-edit.css',
})
export class ProfileEdit implements OnInit {
  private fb = inject(FormBuilder);
  private profilesService = inject(ProfilesService);
  private toast = inject(ToastService);
  auth = inject(AuthService);

  profile = signal<ProfileDto | null>(null);
  loading = signal(true);
  submitting = signal(false);
  success = signal(false);
  error = signal<string | null>(null);

  publishedPct = computed(() => {
    const p = this.profile();
    const owned = p?.stats?.projectsOwned ?? 0;
    const pub = p?.stats?.projectsPublished ?? 0;
    return owned > 0 ? Math.round((pub / owned) * 100) : 0;
  });

  form = this.fb.group({
    displayName: ['', [Validators.required, Validators.maxLength(100)]],
    bio: ['', Validators.maxLength(1000)],
  });

  ngOnInit(): void {
    this.profilesService.getMyProfile().subscribe({
      next: (p) => {
        this.profile.set(p);
        this.form.setValue({ displayName: p.displayName, bio: p.bio ?? '' });
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.success.set(false);
    this.error.set(null);
    const v = this.form.value;
    this.profilesService.updateProfile({ displayName: v.displayName!, bio: v.bio || null }).subscribe({
      next: () => {
        this.success.set(true);
        this.submitting.set(false);
        this.toast.show('Profile updated!', 'success');
        this.profilesService.getMyProfile().subscribe((p) => this.profile.set(p));
      },
      error: (err) => {
        this.error.set(err?.error?.message || 'Update failed.');
        this.submitting.set(false);
        this.toast.show('Failed to update profile.', 'error');
      },
    });
  }
}
