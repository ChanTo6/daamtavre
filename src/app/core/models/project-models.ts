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

export enum DerivationType {
  Continuation = 0,
  Collaboration = 1,
}

export enum AssetUploadStatus {
  Scanning = 0,
  Approved = 1,
  Rejected = 2,
}

export const ASSET_UPLOAD_STATUS_LABELS: Record<AssetUploadStatus, string> = {
  [AssetUploadStatus.Scanning]: 'Scanning',
  [AssetUploadStatus.Approved]: 'Approved',
  [AssetUploadStatus.Rejected]: 'Rejected',
};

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

export interface AssetStatusChangedEvent {
  assetId: number;
  projectId: number;
  uploadStatus: AssetUploadStatus;
  rejectionReason: string | null;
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

export interface MusicProjectDetailDto extends MusicProjectSummaryDto {
  assets: ProjectAssetDto[];
}

export interface ContributorDto {
  userId: string;
  displayName: string;
  role: number;
  assetsUploaded: number;
  versionsCreated: number;
  commentsCount: number;
  contributingSince: string;
}

export interface CreateMusicProjectRequest {
  title: string;
  description: string | null;
  genre: string | null;
  projectType: ProjectType;
  isOpenForRemix: boolean;
}

export interface UpdateMusicProjectRequest {
  title: string;
  description: string | null;
  genre: string | null;
  projectType: ProjectType;
  status: ProjectStatus;
  isOpenForRemix: boolean;
}

export interface ForkProjectRequest {
  title: string;
  description: string | null;
  derivationType: DerivationType;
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

export interface CreateProjectVersionRequest {
  title: string;
  notes: string | null;
  assetIds: number[];
}

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  [ProjectType.LyricsOnly]: 'Lyrics Only',
  [ProjectType.BeatOnly]: 'Beat Only',
  [ProjectType.PartialBoth]: 'Partial Both',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  [ProjectStatus.Open]: 'Open',
  [ProjectStatus.InProgress]: 'In Progress',
  [ProjectStatus.Completed]: 'Completed',
  [ProjectStatus.Closed]: 'Closed',
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  [AssetType.Lyrics]: 'Text',
  [AssetType.Beat]: 'Beat',
  [AssetType.FullTrack]: 'Audio',
  [AssetType.Other]: 'Other',
};

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.flac'];
const DOCUMENT_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt'];

/** Allowed file extensions per asset type; must mirror AssetTypeRules.cs on the API. */
export const ASSET_TYPE_EXTENSIONS: Record<AssetType, string[]> = {
  [AssetType.Lyrics]: DOCUMENT_EXTENSIONS,
  [AssetType.Beat]: AUDIO_EXTENSIONS,
  [AssetType.FullTrack]: AUDIO_EXTENSIONS,
  [AssetType.Other]: DOCUMENT_EXTENSIONS,
};

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface DashboardSummaryDto {
  totalProjects: number;
  publishedCount: number;
  draftCount: number;
}
