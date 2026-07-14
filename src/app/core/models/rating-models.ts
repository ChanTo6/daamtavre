export interface ProjectRatingSummaryDto {
  averageRating: number;
  ratingsCount: number;
  myScore: number | null;
}

export interface RateProjectRequest {
  score: number;
}
