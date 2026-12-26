import { sandbox } from '/assets/site.js';

window.SwaggerUIBundle({
  url: '/openapi.json',
  dom_id: '#swagger',
  docExpansion: 'none',
  tryItOutEnabled: true,
  requestInterceptor: (request) => { request.headers['X-Sandbox-Id'] ??= sandbox; return request; },
});
