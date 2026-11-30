import { Router } from 'express';
import {
  deleteCommentById,
  deletePostById,
  getPostDetail,
  patchComment,
  patchPost,
  postComment,
} from '../controllers/post.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

export const postRouter = Router();

// 토큰이 있으면 canManage(방장·관리자 여부)를 함께 돌려준다.
postRouter.get('/:postId', optionalAuth, getPostDetail);
postRouter.patch('/:postId', requireAuth, patchPost);
postRouter.delete('/:postId', requireAuth, deletePostById);
postRouter.post('/:postId/comments', requireAuth, postComment);

export const commentRouter = Router();

commentRouter.patch('/:commentId', requireAuth, patchComment);
commentRouter.delete('/:commentId', requireAuth, deleteCommentById);
