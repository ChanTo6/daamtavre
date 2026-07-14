import { Component, DestroyRef, OnInit, signal, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { HttpEventType } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { ProjectsService } from '../../../core/services/projects.service';
import { CommentsService } from '../../../core/services/comments.service';
import { RatingsService } from '../../../core/services/ratings.service';
import { CollaborationService } from '../../../core/services/collaboration.service';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { RealtimeService } from '../../../core/services/realtime.service';
import {
  MusicProjectDetailDto,
  ContributorDto,
  ProjectStatus,
  AssetType,
  AssetUploadStatus,
  PROJECT_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  ASSET_TYPE_LABELS,
  ASSET_TYPE_EXTENSIONS,
  ASSET_UPLOAD_STATUS_LABELS,
  UpdateMusicProjectRequest,
} from '../../../core/models/project-models';
import { CommentDto } from '../../../core/models/comment-models';
import { ProjectRatingSummaryDto } from '../../../core/models/rating-models';
import { toStarRating } from '../../../shared/utils/star-rating';
import { formatSize } from '../../../shared/utils/format';

function addReply(comments: CommentDto[], parentId: number, reply: CommentDto): CommentDto[] {
  return comments.map((c) =>
    c.id === parentId
      ? { ...c, replies: [...c.replies, reply] }
      : { ...c, replies: addReply(c.replies, parentId, reply) },
  );
}

function removeComment(comments: CommentDto[], commentId: number): CommentDto[] {
  return comments
    .filter((c) => c.id !== commentId)
    .map((c) => ({ ...c, replies: removeComment(c.replies, commentId) }));
}

@Component({
  selector: 'app-project-detail',
  standalone: false,
  templateUrl: './project-detail.html',
  styleUrl: './project-detail.css',
})
export class ProjectDetail implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private projectsService = inject(ProjectsService);
  private commentsService = inject(CommentsService);
  private ratingsService = inject(RatingsService);
  private collaborationService = inject(CollaborationService);
  private toast = inject(ToastService);
  private confirmDialog = inject(ConfirmDialogService);
  private destroyRef = inject(DestroyRef);
  private realtime = inject(RealtimeService);
  auth = inject(AuthService);

  project = signal<MusicProjectDetailDto | null>(null);
  rating = signal<ProjectRatingSummaryDto | null>(null);
  comments = signal<CommentDto[]>([]);
  contributors = signal<ContributorDto[]>([]);

  loading = signal(true);
  error = signal<string | null>(null);

  editing = signal(false);
  editError = signal<string | null>(null);
  editSubmitting = signal(false);

  commentText = '';
  replyingToId: number | null = null;
  commentSubmitting = signal(false);
  commentError = signal<string | null>(null);

  hoverRating = 0;
  ratingSubmitting = signal(false);

  collab = signal<string | null>(null);
  collabSubmitting = signal(false);

  /** null = "I don't want to upload anything" (the third dropdown choice). */
  uploadAssetType = signal<AssetType | null>(null);
  uploadAssetTypeOptions = [
    { value: AssetType.Lyrics, label: 'Text' },
    { value: AssetType.FullTrack, label: 'Audio' },
  ];
  uploadNotes = '';
  selectedFile = signal<File | null>(null);
  uploadSubmitting = signal(false);
  uploadError = signal<string | null>(null);
  /** 'uploading' while the file streams up, 'scanning' once the server has it and the background scan is running. */
  uploadPhase = signal<'idle' | 'uploading' | 'scanning'>('idle');
  uploadProgress = signal(0);

  projectTypeLabels = PROJECT_TYPE_LABELS;
  projectStatusLabels = PROJECT_STATUS_LABELS;
  assetTypeLabels = ASSET_TYPE_LABELS;
  uploadStatusLabels = ASSET_UPLOAD_STATUS_LABELS;
  AssetUploadStatus = AssetUploadStatus;

  editForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', Validators.maxLength(5000)],
    genre: ['', Validators.maxLength(50)],
    projectType: [0, Validators.required],
    status: [0, Validators.required],
    isOpenForRemix: [false],
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = Number(params.get('id'));
      if (id) this.loadAll(id);
    });

    if (this.auth.isAuthenticated()) {
      this.realtime.ensureConnected();
    }
    this.realtime.assetStatusChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      const current = this.project();
      if (!current || current.id !== event.projectId) return;

      this.project.set({
        ...current,
        assets: current.assets.map((a) =>
          a.id === event.assetId
            ? { ...a, uploadStatus: event.uploadStatus, rejectionReason: event.rejectionReason }
            : a,
        ),
      });

      if (this.uploadPhase() === 'scanning') {
        this.uploadPhase.set('idle');
      }

      if (event.uploadStatus === AssetUploadStatus.Approved) {
        this.toast.show('File approved!', 'success');
      } else if (event.uploadStatus === AssetUploadStatus.Rejected) {
        this.toast.show(event.rejectionReason || 'File rejected.', 'error');
      }
    });
  }

  get projectId(): number {
    return this.project()?.id ?? 0;
  }

  get isOwner(): boolean {
    return !!this.project() && this.project()!.ownerId === this.auth.currentUser()?.userId;
  }

  get canRate(): boolean {
    return this.auth.isAuthenticated() && !this.isOwner && !!this.project()?.isPublished;
  }

  get canUpload(): boolean {
    const userId = this.auth.currentUser()?.userId;
    return !!userId && this.contributors().some((c) => c.userId === userId);
  }

  get uploadAccept(): string {
    const assetType = this.uploadAssetType();
    return assetType === null ? '' : ASSET_TYPE_EXTENSIONS[assetType].join(',');
  }

  loadAll(id: number): void {
    this.loading.set(true);
    this.error.set(null);

    const base$ = this.projectsService.getProject(id);
    const contributors$ = this.projectsService.getContributors(id);
    const comments$ = this.commentsService.getComments(id);
    const rating$ = this.ratingsService.getRating(id);

    forkJoin([base$, contributors$, comments$, rating$]).subscribe({
      next: ([proj, contribs, comms, rat]) => {
        this.project.set(proj);
        this.contributors.set(contribs);
        this.comments.set(comms);
        this.rating.set(rat);
        this.loading.set(false);
        this.initEditForm(proj);
      },
      error: () => {
        this.error.set('Project not found or you do not have access.');
        this.loading.set(false);
      },
    });
  }

  initEditForm(p: MusicProjectDetailDto): void {
    this.editForm.setValue({
      title: p.title,
      description: p.description ?? '',
      genre: p.genre ?? '',
      projectType: p.projectType,
      status: p.status,
      isOpenForRemix: p.isOpenForRemix,
    });
  }

  submitEdit(): void {
    if (this.editForm.invalid) return;
    this.editSubmitting.set(true);
    this.editError.set(null);
    const v = this.editForm.value;
    const req: UpdateMusicProjectRequest = {
      title: v.title!,
      description: v.description || null,
      genre: v.genre || null,
      projectType: Number(v.projectType),
      status: Number(v.status) as ProjectStatus,
      isOpenForRemix: !!v.isOpenForRemix,
    };
    this.projectsService.updateProject(this.projectId, req).subscribe({
      next: () => {
        this.editing.set(false);
        this.editSubmitting.set(false);
        this.toast.show('Project updated!', 'success');
        this.loadAll(this.projectId);
      },
      error: (err) => {
        this.editError.set(err?.error?.message || 'Update failed.');
        this.editSubmitting.set(false);
        this.toast.show('Failed to update project.', 'error');
      },
    });
  }

  publish(): void {
    this.projectsService.publishProject(this.projectId).subscribe({
      next: () => { this.toast.show('Project published!', 'success'); this.loadAll(this.projectId); },
      error: () => this.toast.show('Failed to publish project.', 'error'),
    });
  }

  unpublish(): void {
    this.projectsService.unpublishProject(this.projectId).subscribe({
      next: () => { this.toast.show('Project unpublished.', 'info'); this.loadAll(this.projectId); },
      error: () => this.toast.show('Failed to unpublish project.', 'error'),
    });
  }

  async deleteProject(): Promise<void> {
    const confirmed = await this.confirmDialog.confirm(
      `Delete "${this.project()?.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    this.projectsService.deleteProject(this.projectId).subscribe({
      next: () => { this.toast.show('Project deleted.', 'info'); this.router.navigate(['/projects']); },
      error: () => this.toast.show('Could not delete project.', 'error'),
    });
  }

  submitComment(parentId: number | null = null): void {
    if (!this.commentText.trim()) return;
    this.commentSubmitting.set(true);
    this.commentError.set(null);
    this.commentsService.addComment(this.projectId, { content: this.commentText.trim(), parentCommentId: parentId }).subscribe({
      next: (comment) => {
        this.commentText = '';
        this.replyingToId = null;
        this.commentSubmitting.set(false);
        this.toast.show('Comment posted!', 'success');
        this.comments.update((comments) =>
          parentId == null ? [...comments, comment] : addReply(comments, parentId, comment),
        );
      },
      error: () => { this.commentError.set('Failed to post comment.'); this.commentSubmitting.set(false); this.toast.show('Failed to post comment.', 'error'); },
    });
  }

  deleteComment(commentId: number): void {
    this.commentsService.deleteComment(this.projectId, commentId).subscribe({
      next: () => {
        this.toast.show('Comment deleted.', 'info');
        this.comments.update((comments) => removeComment(comments, commentId));
      },
      error: () => this.toast.show('Failed to delete comment.', 'error'),
    });
  }

  setRating(score: number): void {
    if (!this.canRate || this.ratingSubmitting()) return;
    this.ratingSubmitting.set(true);
    this.ratingsService.rateProject(this.projectId, { score }).subscribe({
      next: (r) => { this.rating.set(r); this.ratingSubmitting.set(false); this.toast.show('Rating submitted!', 'success'); },
      error: () => { this.ratingSubmitting.set(false); this.toast.show('Failed to submit rating.', 'error'); },
    });
  }

  requestCollaboration(): void {
    this.collabSubmitting.set(true);
    this.collab.set(null);
    this.collaborationService.createRequest(this.projectId, { message: null }).subscribe({
      next: () => {
        this.collab.set('Request sent!');
        this.collabSubmitting.set(false);
        this.toast.show('Collaboration request sent!', 'success');
      },
      error: (err) => {
        this.collab.set(err?.error || 'Failed to send request.');
        this.collabSubmitting.set(false);
        this.toast.show('Failed to send collaboration request.', 'error');
      },
    });
  }

  stars(rating: number, hover = 0): { filled: boolean; score: number }[] {
    return toStarRating(rating, hover);
  }

  formatSize(bytes: number): string {
    return formatSize(bytes);
  }

  downloadUrl(assetId: number): string {
    return this.projectsService.getAssetDownloadUrl(this.projectId, assetId);
  }

  onAssetTypeChange(value: string): void {
    this.uploadAssetType.set(value === 'none' ? null : (Number(value) as AssetType));
    this.selectedFile.set(null);
    this.uploadError.set(null);
  }

  onFileSelected(event: Event): void {
    const assetType = this.uploadAssetType();
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.uploadError.set(null);

    if (file && assetType !== null) {
      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      const allowed = ASSET_TYPE_EXTENSIONS[assetType];
      if (!allowed.includes(extension)) {
        this.selectedFile.set(null);
        this.uploadError.set(`Unsupported file type. Allowed: ${allowed.join(', ')}`);
        (event.target as HTMLInputElement).value = '';
        return;
      }
    }

    this.selectedFile.set(file);
  }

  submitUpload(): void {
    const file = this.selectedFile();
    const assetType = this.uploadAssetType();
    if (!file || assetType === null) return;

    this.uploadSubmitting.set(true);
    this.uploadError.set(null);
    this.uploadProgress.set(0);
    this.uploadPhase.set('uploading');

    this.projectsService.uploadAsset(this.projectId, file, assetType, this.uploadNotes.trim() || undefined).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress.set(Math.round((100 * event.loaded) / event.total));
        } else if (event.type === HttpEventType.Response) {
          this.uploadSubmitting.set(false);
          this.uploadPhase.set('scanning');
          this.selectedFile.set(null);
          this.uploadNotes = '';
          this.toast.show('Upload complete, scanning in progress...', 'info');
          this.loadAll(this.projectId);
        }
      },
      error: (err) => {
        this.uploadSubmitting.set(false);
        this.uploadPhase.set('idle');
        this.uploadError.set(err?.error || 'Upload failed.');
        this.toast.show('Failed to upload file.', 'error');
      },
    });
  }

  statusOptions = Object.entries(PROJECT_STATUS_LABELS).map(([v, l]) => ({ value: Number(v), label: l }));
  projectTypeOptions = Object.entries(PROJECT_TYPE_LABELS).map(([v, l]) => ({ value: Number(v), label: l }));
}
