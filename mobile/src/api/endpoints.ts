import { api } from './client';
import { API_BASE } from './config';
import type {
  AuthResponse,
  AssetStreamTokenDto,
  ContentReportDto,
  ReportStatus,
  TwoFactorRecoveryCodes,
  TwoFactorSetup,
  TwoFactorStatus,
  CollaborationRequestDto,
  CommentDto,
  ContributorDto,
  DashboardSummaryDto,
  DerivationType,
  MusicProjectDetailDto,
  MusicProjectSummaryDto,
  MyUploadDto,
  BlockedUserDto,
  PagedResult,
  PendingCollaborationSummaryDto,
  ReportReason,
  ReportTargetType,
  ProfileDto,
  ProjectAssetDto,
  ProjectRatingSummaryDto,
  ProjectStatus,
  ProjectType,
  ProjectVersionSummaryDto,
} from './types';

export interface ProjectQuery {
  status?: ProjectStatus;
  projectType?: ProjectType;
  genre?: string;
  mine?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const auth = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password }),
  register: (email: string, password: string, displayName: string, confirmsMinimumAge: boolean) =>
    api.post<AuthResponse>('/auth/register', { email, password, displayName, confirmsMinimumAge }),
  /** Second step of a sign-in on an account with 2FA: a code or a single-use recovery code. */
  loginTwoFactor: (twoFactorToken: string, input: { code?: string; recoveryCode?: string }) =>
    api.post<AuthResponse>('/auth/login/2fa', { twoFactorToken, ...input }),
  /** Ends every other session and returns a fresh one for this device. */
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<AuthResponse>('/auth/change-password', { currentPassword, newPassword }),
  /** The refresh token is surrendered so the server revokes it, rather than the
   *  client merely forgetting a credential that stays valid for 30 more days. */
  logout: (refreshToken: string | null) => api.post<void>('/auth/logout', { refreshToken }),
  me: () => api.get<AuthResponse>('/auth/me'),
};

export const account = {
  forgotPassword: (email: string) => api.post<void>('/account/forgot-password', { email }),
  resetPassword: (email: string, token: string, newPassword: string) =>
    api.post<void>('/account/reset-password', { email, token, newPassword }),
  confirmEmail: (userId: string, token: string) =>
    api.post<void>('/account/confirm-email', { userId, token }),
  resendConfirmation: () => api.post<void>('/account/resend-confirmation', {}),
  twoFactorStatus: (signal?: AbortSignal) =>
    api.get<TwoFactorStatus>('/account/2fa', undefined, signal),
  twoFactorSetup: () => api.post<TwoFactorSetup>('/account/2fa/setup', {}),
  twoFactorEnable: (code: string) =>
    api.post<TwoFactorRecoveryCodes>('/account/2fa/enable', { code }),
  twoFactorDisable: (password: string) => api.post<void>('/account/2fa/disable', { password }),
  /** Irreversible. See the API's AccountDeletionService for exactly what is erased. */
  deleteMe: (password: string, confirmation: string) =>
    api.delete<{ message: string; projectsRemoved: number }>('/account/me', {
      password,
      confirmation,
    }),
};

export const moderation = {
  report: (input: {
    targetType: ReportTargetType;
    targetId: number;
    reason: ReportReason;
    details: string | null;
  }) => api.post<void>('/reports', input),
  blocks: (signal?: AbortSignal) => api.get<BlockedUserDto[]>('/blocks', undefined, signal),
  block: (userId: string) => api.post<void>(`/blocks/${encodeURIComponent(userId)}`, {}),
  unblock: (userId: string) => api.delete<void>(`/blocks/${encodeURIComponent(userId)}`),
};

/** Moderator-only. The server also insists the moderator has 2FA on. */
export const admin = {
  reports: (status: ReportStatus | null, page: number, signal?: AbortSignal) =>
    api.get<PagedResult<ContentReportDto>>(
      '/admin/reports',
      { status: status ?? undefined, page, pageSize: 25 },
      signal,
    ),
  resolve: (id: number, uphold: boolean, note: string | null) =>
    api.post<void>(`/admin/reports/${id}/resolve`, { uphold, note }),
};

export const projects = {
  list: (query: ProjectQuery, signal?: AbortSignal) =>
    api.get<PagedResult<MusicProjectSummaryDto>>('/projects', { ...query }, signal),
  detail: (id: number, signal?: AbortSignal) =>
    api.get<MusicProjectDetailDto>(`/projects/${id}`, undefined, signal),
  contributors: (id: number, signal?: AbortSignal) =>
    api.get<ContributorDto[]>(`/projects/${id}/contributors`, undefined, signal),
  derivatives: (id: number, signal?: AbortSignal) =>
    api.get<MusicProjectSummaryDto[]>(`/projects/${id}/derivatives`, undefined, signal),
  versions: (id: number, signal?: AbortSignal) =>
    api.get<ProjectVersionSummaryDto[]>(`/projects/${id}/versions`, undefined, signal),
  create: (input: {
    title: string;
    description: string | null;
    genre: string | null;
    projectType: ProjectType;
    isOpenForRemix: boolean;
  }) => api.post<MusicProjectDetailDto>('/projects', input),
  update: (
    id: number,
    input: {
      title: string;
      description: string | null;
      genre: string | null;
      projectType: ProjectType;
      status: ProjectStatus;
      isOpenForRemix: boolean;
    },
  ) => api.put<void>(`/projects/${id}`, input),
  fork: (
    id: number,
    input: { title: string; description: string | null; derivationType: DerivationType },
  ) => api.post<MusicProjectDetailDto>(`/projects/${id}/fork`, input),
  publish: (id: number) => api.post<void>(`/projects/${id}/publish`, {}),
  unpublish: (id: number) => api.post<void>(`/projects/${id}/unpublish`, {}),
  remove: (id: number) => api.delete<void>(`/projects/${id}`),
  uploadAsset: (id: number, form: FormData) =>
    api.postForm<ProjectAssetDto>(`/projects/${id}/assets`, form),
  /** Absolute URL - handed to Linking/the browser rather than fetched through the client. */
  assetDownloadUrl: (projectId: number, assetId: number) =>
    `${API_BASE}/projects/${projectId}/assets/${assetId}/download`,
  /** Fetched with the caller's credentials; the token then stands in for them in the
   *  stream URL, because an audio player cannot attach an Authorization header. */
  assetStreamToken: (projectId: number, assetId: number) =>
    api.get<AssetStreamTokenDto>(`/projects/${projectId}/assets/${assetId}/stream-token`),
  assetStreamUrl: (projectId: number, assetId: number, token: string) =>
    `${API_BASE}/projects/${projectId}/assets/${assetId}/stream?token=${encodeURIComponent(token)}`,
};

export const openProjects = {
  list: (
    query: {
      projectType?: ProjectType;
      genre?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    },
    signal?: AbortSignal,
  ) => api.get<PagedResult<MusicProjectSummaryDto>>('/open-projects', { ...query }, signal),
};

export const community = {
  trending: (
    query: { projectType?: ProjectType; genre?: string; page?: number },
    signal?: AbortSignal,
  ) => api.get<PagedResult<MusicProjectSummaryDto>>('/community/trending', { ...query }, signal),
  topRated: (
    query: { projectType?: ProjectType; genre?: string; page?: number },
    signal?: AbortSignal,
  ) => api.get<PagedResult<MusicProjectSummaryDto>>('/community/top-rated', { ...query }, signal),
};

export const comments = {
  list: (projectId: number, signal?: AbortSignal) =>
    api.get<CommentDto[]>(`/projects/${projectId}/comments`, undefined, signal),
  add: (projectId: number, content: string, parentCommentId: number | null) =>
    api.post<CommentDto>(`/projects/${projectId}/comments`, { content, parentCommentId }),
  remove: (projectId: number, commentId: number) =>
    api.delete<void>(`/projects/${projectId}/comments/${commentId}`),
};

export const ratings = {
  get: (projectId: number, signal?: AbortSignal) =>
    api.get<ProjectRatingSummaryDto>(`/projects/${projectId}/rating`, undefined, signal),
  rate: (projectId: number, score: number) =>
    api.put<ProjectRatingSummaryDto>(`/projects/${projectId}/rating`, { score }),
  remove: (projectId: number) => api.delete<void>(`/projects/${projectId}/rating`),
};

export const collaboration = {
  pendingSummary: (signal?: AbortSignal) =>
    api.get<PendingCollaborationSummaryDto[]>(
      '/collaboration-requests/pending-summary',
      undefined,
      signal,
    ),
  forProject: (projectId: number, signal?: AbortSignal) =>
    api.get<CollaborationRequestDto[]>(
      `/projects/${projectId}/collaboration-requests`,
      undefined,
      signal,
    ),
  request: (projectId: number, message: string | null) =>
    api.post<CollaborationRequestDto>(`/projects/${projectId}/collaboration-requests`, { message }),
  accept: (id: number) => api.put<void>(`/collaboration-requests/${id}/accept`, {}),
  reject: (id: number) => api.put<void>(`/collaboration-requests/${id}/reject`, {}),
  withdraw: (id: number) => api.delete<void>(`/collaboration-requests/${id}`),
};

export const profiles = {
  me: (signal?: AbortSignal) => api.get<ProfileDto>('/profiles/me', undefined, signal),
  byId: (userId: string, signal?: AbortSignal) =>
    api.get<ProfileDto>(`/profiles/${encodeURIComponent(userId)}`, undefined, signal),
  update: (displayName: string, bio: string | null) =>
    api.put<void>('/profiles/me', { displayName, bio }),
};

export const uploads = {
  mine: (page: number, signal?: AbortSignal) =>
    api.get<PagedResult<MyUploadDto>>('/uploads/mine', { page, pageSize: 20 }, signal),
};

export const dashboard = {
  summary: (signal?: AbortSignal) =>
    api.get<DashboardSummaryDto>('/dashboard/summary', undefined, signal),
};
