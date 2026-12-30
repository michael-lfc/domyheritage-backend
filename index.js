/* istanbul ignore file */
import express from 'express';
import { appConfig } from './config';
import Logger from './config/logger';
import config from './config/env';
import db from './src/db';
import { constants } from './src/utils';

const app = express();
global.logger = Logger.createLogger({ label: 'HERITAGE-HAVEN' });

appConfig(app);
const port = config.PORT || 3249;

db.connect()
  .then(() => {
    app.listen(port, () => {
      logger.info(`${constants.HERITAGE_HAVEN_RUNNING} ${port}`);
    });
  })
  .catch((error) => {
    logger.error(error.message);
    process.exit(1);
  });
export default app;
