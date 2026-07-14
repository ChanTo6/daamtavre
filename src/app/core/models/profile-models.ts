import { MusicProjectSummaryDto } from './project-models';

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

export interface UpdateProfileRequest {
  displayName: string;
  bio: string | null;
}
