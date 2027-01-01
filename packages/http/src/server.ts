import type { Express } from 'express';

/** Docker kills a container 10 seconds after asking it to stop, so this has to be sooner. */
const SHUTDOWN_LIMIT_MS = 8000;

interface ServerLogger {
  info(details: object, message: string): void;
  error(details: object, message: string): void;
}

interface ServerOptions {
  app: Express;
  port: number;
  logger: ServerLogger;
  /** Closes what the service uses, such as its database. Runs after the last request is answered. */
  close?: () => Promise<void>;
}

/**
 * Starts listening. When asked to stop, as every deploy does, it takes no new requests, finishes the
 * ones it has and closes everything else before the process ends.
 */
export function startServer({ app, port, logger, close = async () => {} }: ServerOptions): void {
  const server = app.listen(port, (error) => {
    if (error) throw error;
    logger.info({ port }, 'listening');
  });

  const shutDown = async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await close();
  };

  const stop = () => {
    const giveUp = () => {
      logger.error({}, 'could not stop in time');
      process.exit(1);
    };
    setTimeout(giveUp, SHUTDOWN_LIMIT_MS).unref();
    shutDown().then(
      () => {
        logger.info({}, 'stopped');
        process.exit(0);
      },
      (error: unknown) => {
        logger.error({ err: error }, 'could not stop cleanly');
        process.exit(1);
      },
    );
  };
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}
