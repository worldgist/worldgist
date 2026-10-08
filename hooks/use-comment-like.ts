import type { PostComment } from '@/constants/comments';
import { useLikeMutation } from '@/hooks/use-social-mutations';
import { usePostSocial } from '@/hooks/use-post-social';
import { useCallback, useEffect, useState } from 'react';

export function useCommentLike(comment: PostComment) {
  const social = usePostSocial(comment.id);
  const likeMutation = useLikeMutation();
  const [liked, setLiked] = useState(() => Boolean(comment.likedByMe || social.liked));
  const [baseLikes, setBaseLikes] = useState(comment.likes);

  useEffect(() => {
    setBaseLikes(comment.likes);
    if (comment.likedByMe) setLiked(true);
  }, [comment.id, comment.likedByMe, comment.likes]);

  const toggle = useCallback(() => {
    const next = !liked;
    setLiked(next);
    likeMutation.mutate(comment.id, {
      onSuccess: (data) => {
        if (data && typeof data === 'object' && 'liked' in data && typeof data.liked === 'boolean') {
          setLiked(data.liked);
          if ('like_count' in data && typeof data.like_count === 'number') {
            setBaseLikes(Math.max(0, data.like_count - (data.liked ? 1 : 0)));
          }
          return;
        }
        setLiked(next);
      },
      onError: () => setLiked(!next),
    });
  }, [comment.id, likeMutation, liked]);

  return {
    liked,
    likeTotal: baseLikes + (liked ? 1 : 0),
    toggle,
    busy: likeMutation.isPending,
  };
}
