/**
 * Mirrors the API's DTOs and enums. The API serializes enums as their numeric values, so
 * these must stay aligned with the C# declarations in `Models/Enums/` - adding a member in
 * the middle on either side silently reinterprets stored data.
 */

export enum ProjectType {
  LyricsOnly = 0,
  BeatOnly = 1,
  PartialBoth = 2,
}

export enum ProjectStatus {
  Open = 0,
  InProgress = 1,
  Completed = 2,
  Closed = 3,
}

export enum AssetType {
  Lyrics = 0,
  Beat = 1,
  FullTrack = 2,
  Other = 3,
}

export enum AssetUploadStatus {
  Scanning = 0,
  Approved = 1,
  Rejected = 2,
}

export enum CollaborationStatus {
  Pending = 0,
  Accepted = 1,
  Rejected = 2,
  Withdrawn = 3,
}

export enum ContributorRole {
  Owner = 0,
  Collaborator = 1,
}

export enum DerivationType {
  Continuation = 0,
  Collaboration = 1,
}

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  [ProjectType.LyricsOnly]: 'Lyrics only',
  [ProjectType.BeatOnly]: 'Beat only',
  [ProjectType.PartialBoth]: 'Lyrics + beat',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  [ProjectStatus.Open]: 'Open',
  [ProjectStatus.InProgress]: 'In progress',
  [ProjectStatus.Completed]: 'Completed',
  [ProjectStatus.Closed]: 'Closed',
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.Lyrics]: 'Text',
  [AssetType.Beat]: 'Beat',
  [AssetType.FullTrack]: 'Audio',
  [AssetType.Other]: 'Other',
};

export const ASSET_UPLOAD_STATUS_LABELS: Record<AssetUploadStatus, string> = {
  [AssetUploadStatus.Scanning]: 'Scanning',
  [AssetUploadStatus.Approved]: 'Approved',
  [AssetUploadStatus.Rejected]: 'Rejected',
};

export const DERIVATION_TYPE_LABELS: Record<DerivationType, string> = {
  [DerivationType.Continuation]: 'Continuation',
  [DerivationType.Collaboration]: 'Collaboration',
};

/**
 * Kept in sync with the server's AssetTypeRules. Only Lyrics ("Text") and FullTrack
 * ("Audio") are uploadable; the server rejects the other two outright.
 */
export const ASSET_TYPE_EXTENSIONS: Record<AssetType, string[]> = {
  [AssetType.Lyrics]: ['.pdf', '.doc', '.docx', '.txt'],
  [AssetType.Beat]: ['.mp3', '.wav', '.ogg', '.m4a', '.flac'],
  [AssetType.FullTrack]: ['.mp3', '.wav', '.ogg', '.m4a', '.flac'],
  [AssetType.Other]: ['.pdf', '.doc', '.docx', '.txt'],
};

/** MIME types handed to the document picker, matching ASSET_TYPE_EXTENSIONS. */
export const ASSET_TYPE_MIME: Record<AssetType, string[]> = {
  [AssetType.Lyrics]: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
  ],
  [AssetType.Beat]: ['audio/*'],
  [AssetType.FullTrack]: ['audio/*'],
  [AssetType.Other]: ['application/pdf', 'text/plain'],
};

export const UPLOADABLE_ASSET_TYPES = [AssetType.Lyrics, AssetType.FullTrack] as const;

export interface AuthResponse {
  userId: string;
  email: string;
  displayName: string;
  /** Only sent to native clients (X-Client-Type: native); browsers get an HttpOnly cookie. */
  accessToken?: string | null;
  /** Also native-only; redeemed at /account/refresh when the access token expires. */
  refreshToken?: string | null;
}

export enum ReportTargetType {
  Project = 0,
  Comment = 1,
}

export enum ReportReason {
  Spam = 0,
  Harassment = 1,
  HateSpeech = 2,
  SexualContent = 3,
  Violence = 4,
  Copyright = 5,
  Other = 6,
}

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  [ReportReason.Spam]: 'Spam',
  [ReportReason.Harassment]: 'Harassment or bullying',
  [ReportReason.HateSpeech]: 'Hate speech',
  [ReportReason.SexualContent]: 'Sexual content',
  [ReportReason.Violence]: 'Violence',
  [ReportReason.Copyright]: 'Copyright - I hold the rights to this',
  [ReportReason.Other]: 'Something else',
};

export interface BlockedUserDto {
  userId: string;
  displayName: string;
  blockedAt: string;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface MusicProjectSummaryDto {
  id: number;
  title: string;
  description: string | null;
  genre: string | null;
  projectType: ProjectType;
  status: ProjectStatus;
  ownerId: string;
  ownerDisplayName: string;
  createdAt: string;
  updatedAt: string;
  isOpenForRemix: boolean;
  isPublished: boolean;
  publishedAt: string | null;
  averageRating: number;
  ratingsCount: number;
  parentProjectId: number | null;
  parentProjectTitle: string | null;
  derivationType: DerivationType | null;
  originalProjectId: number | null;
  originalAuthorId: string | null;
  originalAuthorDisplayName: string | null;
}

export interface ProjectAssetDto {
  id: number;
  assetType: AssetType;
  fileName: string;
  filePath: string;
  contentType: string;
  fileSizeBytes: number;
  notes: string | null;
  uploadedById: string;
  uploadedByDisplayName: string;
  uploadedAt: string;
  uploadStatus: AssetUploadStatus;
  rejectionReason: string | null;
}

export interface MusicProjectDetailDto extends MusicProjectSummaryDto {
  assets: ProjectAssetDto[];
}

export interface ContributorDto {
  userId: string;
  displayName: string;
  role: ContributorRole;
  contributingSince: string;
  assetsUploaded: number;
  versionsCreated: number;
  commentsCount: number;
}

export interface CommentDto {
  id: number;
  projectId: number;
  authorId: string;
  authorDisplayName: string;
  content: string;
  createdAt: string;
  parentCommentId: number | null;
  replies: CommentDto[];
  /** The reader blocked this author; content and name are placeholders. */
  isFromBlockedUser: boolean;
}

export interface ProjectRatingSummaryDto {
  averageRating: number;
  ratingsCount: number;
  myScore: number | null;
}

export interface CollaborationRequestDto {
  id: number;
  projectId: number;
  requesterId: string;
  requesterDisplayName: string;
  message: string | null;
  status: CollaborationStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface PendingCollaborationSummaryDto {
  projectId: number;
  projectTitle: string;
  pendingCount: number;
}

export interface ProfileStatsDto {
  projectsOwned: number;
  projectsPublished: number;
  collaborationsCount: number;
  forksReceived: number;
  averageRatingReceived: number | null;
}

export interface ProfileDto {
  userId: string;
  displayName: string;
  bio: string | null;
  memberSince: string;
  stats: ProfileStatsDto;
  projects: MusicProjectSummaryDto[];
  collaborations: MusicProjectSummaryDto[];
}

export interface DashboardSummaryDto {
  totalProjects: number;
  publishedCount: number;
  draftCount: number;
}

export interface MyUploadDto {
  id: number;
  projectId: number;
  projectTitle: string;
  assetType: AssetType;
  fileName: string;
  fileSizeBytes: number;
  uploadStatus: AssetUploadStatus;
  rejectionReason: string | null;
  uploadedAt: string;
}

export interface ProjectVersionSummaryDto {
  id: number;
  projectId: number;
  versionNumber: number;
  title: string;
  notes: string | null;
  createdById: string;
  createdByDisplayName: string;
  createdAt: string;
  assetCount: number;
}

export interface AssetStatusChangedEvent {
  assetId: number;
  projectId: number;
  uploadStatus: AssetUploadStatus;
  rejectionReason: string | null;
}
