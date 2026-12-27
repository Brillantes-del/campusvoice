import { createClient } from '@supabase/supabase-js';
import { HttpError } from '../errors.js';

export function getSupabaseConfiguration() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

  if (
    !url || !serviceRoleKey || !anonKey
    || url.includes('your-project-ref')
    || serviceRoleKey.includes('replace-with')
    || anonKey.includes('replace-with')
  ) {
    throw new HttpError(503, 'The database service is not configured yet.', 'DATABASE_NOT_CONFIGURED');
  }

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== '127.0.0.1') {
      throw new Error('invalid protocol');
    }
  } catch {
    throw new HttpError(503, 'The database URL is invalid.', 'INVALID_DATABASE_CONFIGURATION');
  }

  return { url, serviceRoleKey, anonKey };
}

function createServiceClient() {
  const { url, serviceRoleKey } = getSupabaseConfiguration();
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function createAuthClient() {
  const { url, anonKey } = getSupabaseConfiguration();
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function mapSupabaseError(error, fallbackCode = 'DATABASE_ERROR') {
  if (!error) return null;
  if (error.message?.includes('fetch failed') || error.message?.includes('network') || error.name === 'TypeError') {
    return new HttpError(503, 'The database service is temporarily unreachable.', 'DATABASE_UNAVAILABLE');
  }
  if (error.code === 'PGRST205' || error.code === '42P01') {
    return new HttpError(503, 'The feedback database tables are not available yet.', 'DATABASE_SCHEMA_NOT_READY');
  }
  if (error.code === '23505') {
    const duplicateDetails = `${error.constraint || ''} ${error.details || ''} ${error.message || ''}`.toLowerCase();
    if (duplicateDetails.includes('reference_code')) {
      return new HttpError(409, 'A reference code collision occurred. Please retry.', 'REFERENCE_CODE_COLLISION');
    }
    return new HttpError(409, 'A duplicate database record already exists.', 'DUPLICATE_RECORD');
  }
  if (error.code === '23503') {
    return new HttpError(400, 'The submitted category or feedback record is invalid.', 'INVALID_DATABASE_REFERENCE');
  }
  if (error.code === 'P0002') {
    return new HttpError(404, 'Feedback was not found.', 'FEEDBACK_NOT_FOUND');
  }
  if (error.code === '22023') {
    return new HttpError(400, 'The requested feedback update is invalid.', 'INVALID_UPDATE');
  }
  if (error.status === 401 || error.status === 403) {
    return new HttpError(503, 'The database rejected the server credentials.', 'DATABASE_AUTH_ERROR');
  }
  if (error.status >= 500 || error.code === 'ECONNRESET') {
    return new HttpError(503, 'The database service is temporarily unavailable.', 'DATABASE_UNAVAILABLE');
  }
  if (error.message?.toLowerCase().includes('invalid api key')) {
    return new HttpError(503, 'The database credentials are invalid or do not belong to this project.', 'DATABASE_AUTH_ERROR');
  }
  return new HttpError(503, 'The database could not complete this request.', fallbackCode);
}

export function createSupabaseRepository() {
  let supabase;
  const getSupabase = () => {
    supabase ||= createServiceClient();
    return supabase;
  };

  return {
    async listCategories() {
      const { data, error } = await getSupabase()
        .from('categories')
        .select('id,name,description')
        .order('name', { ascending: true });
      if (error) throw mapSupabaseError(error);
      return data || [];
    },

    async createFeedback({ type, category, message, referenceCode }) {
      const serviceClient = getSupabase();
      const { data: categories, error: categoryError } = await serviceClient
        .from('categories')
        .select('id,name')
        .eq('name', category)
        .limit(1);
      if (categoryError) throw mapSupabaseError(categoryError);

      const categoryRecord = categories?.[0];
      if (!categoryRecord) {
        throw new HttpError(503, 'The selected feedback category is not configured.', 'CATEGORIES_NOT_CONFIGURED');
      }

      const { data, error } = await serviceClient
        .from('feedback')
        .insert({
          type,
          category_id: categoryRecord.id,
          message,
          status: 'Pending',
          is_archived: false,
          reference_code: referenceCode,
        })
        .select('id,type,status,created_at,reference_code,category:categories(name)')
        .single();
      if (error) throw mapSupabaseError(error);
      return data;
    },

    async listFeedback({ search, status, categoryId, archived = false }) {
      let query = getSupabase()
        .from('feedback')
        .select('id,type,message,status,is_archived,created_at,updated_at,category:categories(id,name),history:feedback_updates(id,status,admin_note,created_at)')
        .order('created_at', { ascending: false })
        .limit(100);

      if (status) query = query.eq('status', status);
      if (categoryId) query = query.eq('category_id', categoryId);
      query = query.eq('is_archived', archived);

      if (search) {
        const terms = search.split(/\s+/).filter(Boolean).slice(0, 6);
        for (const term of terms) {
          query = query.ilike('message', `%${term}%`);
        }
      }

      const { data, error } = await query;
      if (error) throw mapSupabaseError(error);
      return data || [];
    },

    async updateFeedback({ id, status, adminNote, categoryId }) {
      const { data, error } = await getSupabase().rpc('admin_update_feedback', {
        p_feedback_id: id,
        p_status: status,
        p_admin_note: adminNote,
        p_category_id: categoryId || null,
      });
      if (error) {
        if (error.code === '42883') {
          throw new HttpError(503, 'Status history updates are not configured yet.', 'DATABASE_UPDATE_FUNCTION_NOT_READY');
        }
        throw mapSupabaseError(error);
      }

      return Array.isArray(data) ? data[0] : data;
    },

    async moderateFeedback({ id, isArchived, reason }) {
      const { data, error } = await getSupabase().rpc('admin_moderate_feedback', {
        p_feedback_id: id,
        p_is_archived: isArchived,
        p_reason: reason,
      });
      if (error) throw mapSupabaseError(error);
      return Array.isArray(data) ? data[0] : data;
    },

    async getHealthCategoryCount() {
      const { count, error } = await getSupabase()
        .from('categories')
        .select('id', { count: 'exact', head: true });
      if (error) throw mapSupabaseError(error);
      return count;
    },

    async getFeedbackStats() {
      const serviceClient = getSupabase();
      const statusCounts = { total: 0, Pending: 0, 'Under Review': 0, Resolved: 0 };

      const totalResult = await serviceClient
        .from('feedback')
        .select('id', { count: 'exact', head: true })
        .eq('is_archived', false);
      if (totalResult.error) throw mapSupabaseError(totalResult.error);
      statusCounts.total = totalResult.count || 0;

      for (const status of ['Pending', 'Under Review', 'Resolved']) {
        const statusResult = await serviceClient
          .from('feedback')
          .select('id', { count: 'exact', head: true })
          .eq('status', status)
          .eq('is_archived', false);
        if (statusResult.error) throw mapSupabaseError(statusResult.error);
        statusCounts[status] = statusResult.count || 0;
      }

      return statusCounts;
    },

    async getFeedbackByReferenceCode(referenceCode) {
      const { data, error } = await getSupabase()
        .from('feedback')
        .select('reference_code,status,created_at')
        .eq('reference_code', referenceCode)
        .eq('is_archived', false)
        .maybeSingle();
      if (error) throw mapSupabaseError(error);
      return data;
    },

    async getSchemaStatus() {
      const serviceClient = getSupabase();
      const archiveCheck = await serviceClient
        .from('feedback')
        .select('is_archived')
        .limit(1);
      const referenceCheck = await serviceClient
        .from('feedback')
        .select('reference_code')
        .limit(1);
      return {
        archiveColumnReady: !archiveCheck.error,
        referenceCodeColumnReady: !referenceCheck.error,
      };
    },
  };
}

export async function verifySupabaseAdminToken(token) {
  const supabase = createAuthClient();

  let data;
  let error;
  try {
    ({ data, error } = await supabase.auth.getUser(token));
  } catch {
    throw new HttpError(503, 'Administrator authentication is temporarily unavailable.', 'AUTH_UNAVAILABLE');
  }

  if (error) {
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      throw new HttpError(401, 'The administrator access token is invalid or expired.', 'INVALID_ADMIN_TOKEN');
    }
    throw new HttpError(503, 'Administrator authentication is temporarily unavailable.', 'AUTH_UNAVAILABLE');
  }

  const user = data?.user;
  if (!user?.id) {
    throw new HttpError(401, 'The administrator access token is invalid or expired.', 'INVALID_ADMIN_TOKEN');
  }

  if (user.app_metadata?.role !== 'admin') return null;
  return { id: user.id, email: user.email || null };
}
