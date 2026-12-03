import {
  AssetType,
  AssetUploadStatus,
  CollaborationStatus,
  DerivationType,
  ProjectStatus,
  ProjectType,
  ReportReason,
  ReportStatus,
} from '../api/types';
import type { TranslationKey } from './en';

/** Enum values mapped to dictionary keys; render with `t(PROJECT_TYPE_LABELS[value])`. */
export const PROJECT_TYPE_LABELS: Record<ProjectType, TranslationKey> = {
  [ProjectType.LyricsOnly]: 'enum.projectType.lyricsOnly',
  [ProjectType.BeatOnly]: 'enum.projectType.beatOnly',
  [ProjectType.PartialBoth]: 'enum.projectType.partialBoth',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, TranslationKey> = {
  [ProjectStatus.Open]: 'enum.projectStatus.open',
  [ProjectStatus.InProgress]: 'enum.projectStatus.inProgress',
  [ProjectStatus.Completed]: 'enum.projectStatus.completed',
  [ProjectStatus.Closed]: 'enum.projectStatus.closed',
};

export const ASSET_TYPE_LABELS: Record<AssetType, TranslationKey> = {
  [AssetType.Lyrics]: 'enum.assetType.lyrics',
  [AssetType.Beat]: 'enum.assetType.beat',
  [AssetType.FullTrack]: 'enum.assetType.fullTrack',
  [AssetType.Other]: 'enum.assetType.other',
};

export const ASSET_UPLOAD_STATUS_LABELS: Record<AssetUploadStatus, TranslationKey> = {
  [AssetUploadStatus.Scanning]: 'enum.uploadStatus.scanning',
  [AssetUploadStatus.Approved]: 'enum.uploadStatus.approved',
  [AssetUploadStatus.Rejected]: 'enum.uploadStatus.rejected',
};

export const DERIVATION_TYPE_LABELS: Record<DerivationType, TranslationKey> = {
  [DerivationType.Continuation]: 'enum.derivation.continuation',
  [DerivationType.Collaboration]: 'enum.derivation.collaboration',
};

export const REPORT_REASON_LABELS: Record<ReportReason, TranslationKey> = {
  [ReportReason.Spam]: 'enum.reportReason.spam',
  [ReportReason.Harassment]: 'enum.reportReason.harassment',
  [ReportReason.HateSpeech]: 'enum.reportReason.hateSpeech',
  [ReportReason.SexualContent]: 'enum.reportReason.sexualContent',
  [ReportReason.Violence]: 'enum.reportReason.violence',
  [ReportReason.Copyright]: 'enum.reportReason.copyright',
  [ReportReason.Other]: 'enum.reportReason.other',
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, TranslationKey> = {
  [ReportStatus.Pending]: 'enum.reportStatus.pending',
  [ReportStatus.Actioned]: 'enum.reportStatus.actioned',
  [ReportStatus.Dismissed]: 'enum.reportStatus.dismissed',
};

export const COLLABORATION_STATUS_LABELS: Record<CollaborationStatus, TranslationKey> = {
  [CollaborationStatus.Pending]: 'enum.collabStatus.pending',
  [CollaborationStatus.Accepted]: 'enum.collabStatus.accepted',
  [CollaborationStatus.Rejected]: 'enum.collabStatus.rejected',
  [CollaborationStatus.Withdrawn]: 'enum.collabStatus.withdrawn',
};
