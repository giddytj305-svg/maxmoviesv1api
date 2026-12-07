import { callCinemaxProcedure } from '../../providers/cinemax/client.js';
import { requireStringParam, sendSuccess } from '../../utils/response.js';

export async function searchNovels(req, res) {
  const keyword = requireStringParam(req.query.keyword, 'keyword');
  const data = await callCinemaxProcedure('novels.search', { keyword });
  return sendSuccess(res, data);
}

export async function getNovelChapters(req, res) {
  const novelId = requireStringParam(req.query.novelId, 'novelId');
  const data = await callCinemaxProcedure('novels.chapters', { novelId });
  return sendSuccess(res, data);
}

export async function getNovelChapterContent(req, res) {
  const fileUrl = requireStringParam(req.query.fileUrl, 'fileUrl');
  const data = await callCinemaxProcedure('novels.chapter', { fileUrl });
  return sendSuccess(res, data);
}

