import { sha256 } from './js/sha256.js'; // 需新建或引入SHA-256实现

// Vercel Middleware to inject environment variables
export default async function middleware(request) {
  // Get the URL from the request
  const url = new URL(request.url);

  // Only process HTML pages
  const isHtmlPage = url.pathname.endsWith('.html') || url.pathname.endsWith('/') || url.pathname.startsWith('/s=');

  if (!isHtmlPage) {
    return; // Let the request pass through unchanged
  }

  // 避免无限循环：Middleware 内调用 fetch(request) 会再次经过 Middleware，
  // 带有该标记头的内部请求直接放行，不再发起 fetch。
  if (request.headers.get('x-libretv-middleware-fetch') === '1') {
    return; // Let the internal fetch pass through unchanged
  }

  // Fetch the original response (internal fetch bypasses middleware via header)
  const internalRequest = new Request(request);
  internalRequest.headers.set('x-libretv-middleware-fetch', '1');
  const response = await fetch(internalRequest);

  // Check if it's an HTML response
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response; // Return the original response if not HTML
  }

  // Get the HTML content
  const originalHtml = await response.text();

  // Replace the placeholder with actual environment variable
  // If PASSWORD is not set, replace with empty string
  const password = process.env.PASSWORD || '';
  let passwordHash = '';
  if (password) {
    passwordHash = await sha256(password);
  }

  // 替换密码占位符
  let modifiedHtml = originalHtml.replace(
    'window.__ENV__.PASSWORD = "{{PASSWORD}}";',
    `window.__ENV__.PASSWORD = "${passwordHash}"; // SHA-256 hash`
  );

  // 修复Response构造
  return new Response(modifiedHtml, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

export const config = {
  matcher: ['/', '/((?!api|_next/static|_vercel|favicon.ico).*)'],
};
