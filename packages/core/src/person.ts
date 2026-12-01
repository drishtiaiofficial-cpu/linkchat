export const MAX_DM_PER_PERSON_PER_DAY = 3;

/** One first message per person per post: the person limit key. */
export const personKey = (userId: string, postId: string | null | undefined): string => `${userId}@${postId ?? 'none'}`;
