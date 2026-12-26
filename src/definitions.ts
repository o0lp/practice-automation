import { appRoutes } from './routes/apps.ts';
import { authRoutes, mailRoutes } from './routes/auth.ts';
import { graphqlRoutes } from './routes/graphql.ts';
import { httpRoutes } from './routes/http.ts';
import { resourceRoutes } from './routes/resources.ts';
import { sandboxRoutes } from './routes/sandbox.ts';

/** Routes that read or change sandbox data. They run inside the sandbox's Durable Object. */
export const sandboxed = [...resourceRoutes, ...authRoutes, ...mailRoutes, ...appRoutes, ...graphqlRoutes, ...sandboxRoutes];
/** Routes with no data. They run in the Worker, so slow ones don't keep a Durable Object awake. */
export const stateless = httpRoutes;
export const allRoutes = [...sandboxed, ...stateless];
