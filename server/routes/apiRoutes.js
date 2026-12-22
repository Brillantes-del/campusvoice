import { Router } from 'express';
import {
  CATEGORIES,
  DEFAULT_FEEDBACK_LIMIT,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
  MAX_ADMIN_NOTE_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_SEARCH_LENGTH,
} from '../config/categories.js';
import { HttpError } from '../errors.js';
import { createRequireAdmin } from '../middleware/requireAdmin.js';
import { createPublicRateLimit } from '../middleware/publicRateLimit.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEARCH_CHARACTERS = /[^\p{L}\p{N}\s'-]/gu;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function rejectUnknownFields(value, allowedFields) {
  const unknownFields = Object.keys(value).filter((field) => !allowedFields.includes(field));
  if (unknownFields.length > 0) {
    throw new HttpError(400, 'The request contains unsupported fields.', 'UNSUPPORTED_FIELDS');
  }
}

function normalizeSearch(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > MAX_SEARCH_LENGTH) {
    throw new HttpError(400, `Search must be text with at most ${MAX_SEARCH_LENGTH} characters.`, 'INVALID_SEARCH');
  }

  const search = value.trim().replace(SEARCH_CHARACTERS, ' ').replace(/\s+/g, ' ');
  if (!search) {
    throw new HttpError(400, 'Enter a keyword using letters or numbers.', 'INVALID_SEARCH');
  }
  return search;
}

function validateFeedbackBody(body) {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'Send a JSON object with type, category, and message.', 'INVALID_BODY');
  }
  rejectUnknownFields(body, ['type', 'category', 'message']);

  if (!FEEDBACK_TYPES.includes(body.type)) {
    throw new HttpError(400, 'Type must be complaint or suggestion.', 'INVALID_TYPE');
  }
  if (typeof body.category !== 'string' || !CATEGORIES.includes(body.category)) {
    throw new HttpError(400, 'Choose one of the available feedback categories.', 'INVALID_CATEGORY');
  }
  if (typeof body.message !== 'string') {
    throw new HttpError(400, 'Message must be text.', 'INVALID_MESSAGE');
  }

  const message = body.message.trim();
  if (message.length < 10 || message.length > MAX_MESSAGE_LENGTH) {
    throw new HttpError(400, `Message must be between 10 and ${MAX_MESSAGE_LENGTH} characters.`, 'INVALID_MESSAGE');
  }

  return { type: body.type, category: body.category, message };
}

function validateFeedbackQuery(query) {
  const allowedFields = ['search', 'status', 'category_id'];
  for (const key of Object.keys(query)) {
    if (!allowedFields.includes(key)) {
      throw new HttpError(400, 'Use only search, status, and category_id filters.', 'UNSUPPORTED_FILTER');
    }
  }

  const search = normalizeSearch(query.search);
  const status = query.status;
  if (status !== undefined && !FEEDBACK_STATUSES.includes(status)) {
    throw new HttpError(400, 'Choose a valid feedback status.', 'INVALID_STATUS');
  }

  const categoryId = query.category_id;
  if (categoryId !== undefined && (typeof categoryId !== 'string' || !UUID_PATTERN.test(categoryId))) {
    throw new HttpError(400, 'Category ID must be a valid UUID.', 'INVALID_CATEGORY_ID');
  }

  return { search, status, categoryId };
}

function validateStatusBody(body) {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'Send a JSON object with a status and optional administrative note or category_id.', 'INVALID_BODY');
  }
  rejectUnknownFields(body, ['status', 'admin_note', 'category_id']);

  if (!FEEDBACK_STATUSES.includes(body.status)) {
    throw new HttpError(400, 'Choose a valid feedback status.', 'INVALID_STATUS');
  }

  let adminNote = null;
  if (body.admin_note !== undefined && body.admin_note !== null) {
    if (typeof body.admin_note !== 'string' || body.admin_note.length > MAX_ADMIN_NOTE_LENGTH) {
      throw new HttpError(400, `Administrative note must be text with at most ${MAX_ADMIN_NOTE_LENGTH} characters.`, 'INVALID_ADMIN_NOTE');
    }
    adminNote = body.admin_note.trim() || null;
  }

  let categoryId;
  if (body.category_id !== undefined) {
    if (typeof body.category_id !== 'string' || !UUID_PATTERN.test(body.category_id)) {
      throw new HttpError(400, 'Category ID must be a valid UUID.', 'INVALID_CATEGORY_ID');
    }
    categoryId = body.category_id;
  }

  return { status: body.status, adminNote, categoryId };
}

export function createApiRouter({ repository, verifyAdminToken, aiClassifier, rateLimitOptions } = {}) {
  if (!repository) throw new Error('An API repository is required.');
  const router = Router();
  const requireAdmin = createRequireAdmin(verifyAdminToken);
  const publicRateLimit = createPublicRateLimit(rateLimitOptions);

  router.post('/feedback', publicRateLimit, async (request, response, next) => {
    try {
      const input = validateFeedbackBody(request.body);
      let suggestedCategory = 'Other';
      if (aiClassifier) {
        try {
          suggestedCategory = await aiClassifier(input.message);
        } catch {
          suggestedCategory = 'Other';
        }
      }
      const finalCategory = CATEGORIES.includes(suggestedCategory)
        ? suggestedCategory
        : 'Other';
      const record = await repository.createFeedback({ ...input, category: finalCategory });
      if (!record?.id) {
        throw new HttpError(503, 'The database did not confirm the submission.', 'SUBMISSION_NOT_CONFIRMED');
      }

      return response.status(201).json({
        message: 'Feedback submitted successfully.',
        feedback: {
          id: record.id,
          type: record.type || input.type,
          category: record.category?.name || input.category,
          status: record.status || 'Pending',
          created_at: record.created_at,
        },
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/categories', async (_request, response, next) => {
    try {
      const categories = await repository.listCategories();
      return response.json({ categories });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/feedback', requireAdmin, async (request, response, next) => {
    try {
      const filters = validateFeedbackQuery(request.query);
      const feedback = await repository.listFeedback(filters);
      const stats = typeof repository.getFeedbackStats === 'function'
        ? await repository.getFeedbackStats()
        : {
            total: feedback.length,
            Pending: feedback.filter((item) => item.status === 'Pending').length,
            'Under Review': feedback.filter((item) => item.status === 'Under Review').length,
            Resolved: feedback.filter((item) => item.status === 'Resolved').length,
          };
      return response.json({ feedback, count: feedback.length, stats, limit: DEFAULT_FEEDBACK_LIMIT });
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/feedback/:id/status', requireAdmin, async (request, response, next) => {
    try {
      if (!UUID_PATTERN.test(request.params.id)) {
        throw new HttpError(400, 'Feedback ID must be a valid UUID.', 'INVALID_FEEDBACK_ID');
      }
      const update = validateStatusBody(request.body);
      if (update.categoryId) {
        const categories = await repository.listCategories();
        if (!categories.some((category) => category.id === update.categoryId)) {
          throw new HttpError(400, 'Choose one of the available feedback categories.', 'INVALID_CATEGORY_ID');
        }
      }
      const feedback = await repository.updateFeedback({ id: request.params.id, ...update });
      if (!feedback?.id) {
        throw new HttpError(404, 'Feedback was not found.', 'FEEDBACK_NOT_FOUND');
      }

      return response.json({ message: 'Feedback updated successfully.', feedback });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
