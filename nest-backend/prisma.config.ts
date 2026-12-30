// import dotenv from 'dotenv';
// import { defineConfig } from 'prisma/config';

// dotenv.config({
//   path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
// });

// export default defineConfig({
//   schema: 'prisma/schema.prisma',
//   migrations: {
//     path: 'prisma/migrations',
//   },
//   engine: 'classic',
//   datasource: {
//     // Migrations use the direct connection. Builds (e.g. Vercel's
//     // `prisma generate`) fall back to DATABASE_URL so they don't fail
//     // when DIRECT_URL isn't set.
//     url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? '',
//   },
// });


import dotenv from 'dotenv';
import { defineConfig } from 'prisma/config';

dotenv.config({
  path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
});

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  engine: 'classic',
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
