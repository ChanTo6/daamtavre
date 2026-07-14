export interface CommentDto {
  id: number;
  projectId: number;
  authorId: string;
  authorDisplayName: string;
  content: string;
  createdAt: string;
  parentCommentId: number | null;
  replies: CommentDto[];
}

export interface CreateCommentRequest {
  content: string;
  parentCommentId: number | null;
}
