import { Component, signal, inject } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ProjectsService } from '../../../core/services/projects.service';
import { ToastService } from '../../../core/services/toast.service';
import { ProjectType, PROJECT_TYPE_LABELS } from '../../../core/models/project-models';

@Component({
  selector: 'app-project-create',
  standalone: false,
  templateUrl: './project-create.html',
  styleUrl: './project-create.css',
})
export class ProjectCreate {
  private fb = inject(FormBuilder);
  private projectsService = inject(ProjectsService);
  private router = inject(Router);
  private toast = inject(ToastService);

  submitting = signal(false);
  error = signal<string | null>(null);

  form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', Validators.maxLength(5000)],
    genre: ['', Validators.maxLength(50)],
    projectType: [ProjectType.LyricsOnly, Validators.required],
    isOpenForRemix: [false],
  });

  projectTypeOptions = [
    { value: ProjectType.LyricsOnly, label: PROJECT_TYPE_LABELS[ProjectType.LyricsOnly] },
    { value: ProjectType.BeatOnly, label: PROJECT_TYPE_LABELS[ProjectType.BeatOnly] },
    { value: ProjectType.PartialBoth, label: PROJECT_TYPE_LABELS[ProjectType.PartialBoth] },
  ];

  submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.error.set(null);
    const v = this.form.value;

    this.projectsService.createProject({
      title: v.title!,
      description: v.description || null,
      genre: v.genre || null,
      projectType: Number(v.projectType) as ProjectType,
      isOpenForRemix: !!v.isOpenForRemix,
    }).subscribe({
      next: (project) => {
        this.toast.show('Project created!', 'success');
        this.router.navigate(['/projects', project.id]);
      },
      error: (err) => {
        this.error.set(err?.error?.message || err?.error || 'Failed to create project.');
        this.submitting.set(false);
        this.toast.show('Failed to create project.', 'error');
      },
    });
  }
}
