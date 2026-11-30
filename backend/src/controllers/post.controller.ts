import type { Request, Response } from 'express';
import { currentMemberId, viewerMemberId } from '../middleware/auth.middleware.js';
import {
  createComment,
  editComment,
  editPost,
  getPost,
  removeComment,
  removePost,
} from '../services/post.service.js';
import { parseId, readBody } from '../utils/validation.js';
import { sendData, sendNoContent } from './respond.js';

const postId = (request: Request) => parseId(request.params.postId, '게시글 번호');
const commentId = (request: Request) => parseId(request.params.commentId, '댓글 번호');

export async function getPostDetail(request: Request, response: Response): Promise<void> {
  sendData(response, await getPost(postId(request), viewerMemberId(response)));
}

export async function patchPost(request: Request, response: Response): Promise<void> {
  await editPost(postId(request), currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function deletePostById(request: Request, response: Response): Promise<void> {
  await removePost(postId(request), currentMemberId(response));
  sendNoContent(response);
}

export async function postComment(request: Request, response: Response): Promise<void> {
  sendData(response, await createComment(postId(request), currentMemberId(response), readBody(request.body)), 201);
}

export async function patchComment(request: Request, response: Response): Promise<void> {
  await editComment(commentId(request), currentMemberId(response), readBody(request.body));
  sendNoContent(response);
}

export async function deleteCommentById(request: Request, response: Response): Promise<void> {
  await removeComment(commentId(request), currentMemberId(response));
  sendNoContent(response);
}
