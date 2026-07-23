import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CommentDto } from '../api/types';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/theme-context';
import { formatRelative } from './format';

/**
 * The API already returns comments as a tree (CommentsController rebuilds it from the flat
 * rows), so this just renders it. Indentation stops after two levels - deeper threads would
 * squeeze the text into a column a few characters wide on a phone.
 */
export function CommentThread({
  comments,
  currentUserId,
  onReply,
  onDelete,
  depth = 0,
}: {
  comments: CommentDto[];
  currentUserId: string | null;
  onReply: (comment: CommentDto) => void;
  onDelete: (comment: CommentDto) => void;
  depth?: number;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={depth > 0 ? styles.nested : undefined}>
      {comments.map((comment) => (
        <CommentRow
          key={comment.id}
          comment={comment}
          currentUserId={currentUserId}
          onReply={onReply}
          onDelete={onDelete}
          depth={depth}
        />
      ))}
    </View>
  );
}

function CommentRow({
  comment,
  currentUserId,
  onReply,
  onDelete,
  depth,
}: {
  comment: CommentDto;
  currentUserId: string | null;
  onReply: (comment: CommentDto) => void;
  onDelete: (comment: CommentDto) => void;
  depth: number;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isMine = currentUserId !== null && comment.authorId === currentUserId;

  return (
    <View style={styles.comment}>
      <Text style={styles.author}>
        {comment.authorDisplayName}
        <Text style={styles.timestamp}> · {formatRelative(comment.createdAt)}</Text>
      </Text>
      <Text style={styles.content}>{comment.content}</Text>

      <View style={styles.actions}>
        {currentUserId ? (
          <Pressable onPress={() => onReply(comment)} hitSlop={6}>
            <Text style={styles.action}>Reply</Text>
          </Pressable>
        ) : null}

        {isMine ? (
          confirmingDelete ? (
            <>
              <Pressable
                onPress={() => {
                  setConfirmingDelete(false);
                  onDelete(comment);
                }}
                hitSlop={6}
              >
                <Text style={[styles.action, { color: colors.danger }]}>Confirm delete</Text>
              </Pressable>
              <Pressable onPress={() => setConfirmingDelete(false)} hitSlop={6}>
                <Text style={styles.action}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <Pressable onPress={() => setConfirmingDelete(true)} hitSlop={6}>
              <Text style={[styles.action, { color: colors.danger }]}>Delete</Text>
            </Pressable>
          )
        ) : null}
      </View>

      {comment.replies.length > 0 ? (
        <CommentThread
          comments={comment.replies}
          currentUserId={currentUserId}
          onReply={onReply}
          onDelete={onDelete}
          depth={Math.min(depth + 1, 2)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    nested: {
      marginLeft: spacing.lg,
      borderLeftWidth: 2,
      borderLeftColor: colors.border,
      paddingLeft: spacing.md,
    },
    comment: {
      backgroundColor: colors.surface2,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.sm,
      gap: spacing.xs,
    },
    author: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    timestamp: {
      color: colors.textFaint,
      fontWeight: '400',
    },
    content: {
      color: colors.text,
      fontSize: fontSize.base,
      lineHeight: 21,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    action: {
      color: colors.accentStrong,
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
  });
