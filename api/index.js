import env from '../src/config/env.js';
import app from '../src/app.js';

if (process.env.NODE_ENV !== 'production') {
  app.listen(env.port, () => {
    console.log(`MaxMovies API listening on http://localhost:${env.port}/api/v1`);
  });
}

export default app;

