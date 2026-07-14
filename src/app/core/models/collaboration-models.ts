export enum CollaborationStatus {
  Pending = 0,
  Accepted = 1,
  Rejected = 2,
  Withdrawn = 3,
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

export interface CreateCollaborationRequestRequest {
  message: string | null;
}

export interface PendingCollaborationSummaryDto {
  projectId: number;
  projectTitle: string;
  pendingCount: number;
}
