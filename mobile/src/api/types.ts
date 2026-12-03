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
  emailConfirmed: boolean;
  twoFactorEnabled: boolean;
  isModerator: boolean;
  /** Password was right but the account has 2FA on: no tokens yet. Finish with
   *  /auth/login/2fa, sending twoFactorToken and a code. */
  requiresTwoFactor: boolean;
  twoFactorToken?: string | null;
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
  contentType: string;
  fileSizeBytes: number;
  notes: string | null;
  uploadedById: string;
  uploadedByDisplayName: string;
  uploadedAt: string;
  uploadStatus: AssetUploadStatus;
  rejectionReason: string | null;
}

/** Short-lived permission to stream one asset; see `projects.assetStreamToken`. */
export interface AssetStreamTokenDto {
  token: string;
  expiresAt: string;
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

export interface TwoFactorStatus {
  enabled: boolean;
  recoveryCodesLeft: number;
}

export interface TwoFactorSetup {
  /** Base32 key, grouped for typing by hand. */
  sharedKey: string;
  /** otpauth:// link that authenticator apps open directly. */
  authenticatorUri: string;
}

export interface TwoFactorRecoveryCodes {
  recoveryCodes: string[];
}

export enum ReportStatus {
  Pending = 0,
  Actioned = 1,
  Dismissed = 2,
}

export interface ContentReportDto {
  id: number;
  targetType: ReportTargetType;
  targetId: number;
  reporterId: string;
  reporterDisplayName: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
  reviewedAt: string | null;
  resolutionNote: string | null;
  targetSummary: string | null;
  targetExists: boolean;
}
