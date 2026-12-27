import app from '../server.js';

export default function handler(request, response) {
  const url = new URL(request.url || '/', 'https://campusvoice-api.vercel.app');
  const cleanParams = new URLSearchParams();

  for (const [key, value] of url.searchParams.entries()) {
    if (key !== 'path' && !/^\d+$/.test(key)) {
      cleanParams.append(key, value);
    }
  }

  const search = cleanParams.toString();
  request.url = `${url.pathname}${search ? `?${search}` : ''}`;
  if (typeof request.originalUrl === 'string') {
    request.originalUrl = request.url;
  }

  return app(request, response);
}
