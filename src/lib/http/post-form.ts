import 'server-only';

import { NextResponse } from 'next/server';

const responseHeaders = { 'Cache-Control': 'no-store' };

export function postForm<T extends Response>(handle: (form: FormData, request: Request) => Promise<T>) {
  return async (request: Request) => {
    const origin = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    const url = new URL(request.url);
    const host = request.headers.get('host');
    const browserOrigin = host ? `${url.protocol}//${host}` : url.origin;
    const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
    const appOrigin = configuredUrl ? new URL(configuredUrl).origin : url.origin;

    // No-referrer forms may have an opaque Origin. Browsers still send a same-origin fetch site.
    const sameOrigin = origin && origin !== 'null'
      ? origin === url.origin || origin === browserOrigin || origin === appOrigin
      : site === 'same-origin';
    if (!sameOrigin || (site && site !== 'same-origin' && site !== 'none')) {
      return new NextResponse('Forbidden', { status: 403, headers: responseHeaders });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return new NextResponse('Invalid form submission', { status: 400, headers: responseHeaders });
    }
    return handle(form, request);
  };
}

export function redirectAfterPost(handle: (form: FormData) => Promise<string>) {
  return postForm(async form => new NextResponse(null, {
    status: 303,
    headers: { ...responseHeaders, Location: await handle(form) },
  }));
}
