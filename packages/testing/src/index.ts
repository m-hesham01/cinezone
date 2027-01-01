import { readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { MongoDBContainer } from '@testcontainers/mongodb';
import mongoose from 'mongoose';
import { GenericContainer, Wait } from 'testcontainers';

const COMPOSE_FILE = path.join(__dirname, '../../../infra/docker-compose.yml');

/** Reads the version the stack runs, so an upgrade there is tested here too. */
function findImage(name: string): string {
  const compose = readFileSync(COMPOSE_FILE, 'utf8');
  const image = new RegExp(`image: (${name}:\\S+)`).exec(compose)?.[1];
  if (!image) throw new Error(`No ${name} image in ${COMPOSE_FILE}`);
  return image;
}

export async function startMongo() {
  const container = await new MongoDBContainer(findImage('mongo')).start();
  const url = `${container.getConnectionString()}/test?directConnection=true`;
  // The driver loads `os` with a dynamic import, which Jest doesn't allow, so it is passed in.
  const options = { runtimeAdapters: { os } };
  const connection = await mongoose.createConnection(url, options).asPromise();
  return { container, connection };
}

async function findFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

export async function startKafka() {
  // Kafka tells clients which address to use, so the port has to be known before it starts.
  const port = await findFreePort();
  const container = await new GenericContainer(findImage('apache/kafka'))
    .withExposedPorts({ container: 9092, host: port })
    .withEnvironment({
      KAFKA_NODE_ID: '1',
      KAFKA_PROCESS_ROLES: 'broker,controller',
      KAFKA_CONTROLLER_QUORUM_VOTERS: '1@localhost:9093',
      KAFKA_CONTROLLER_LISTENER_NAMES: 'CONTROLLER',
      KAFKA_LISTENERS: 'PLAINTEXT://:9092,INTERNAL://:29092,CONTROLLER://:9093',
      KAFKA_ADVERTISED_LISTENERS: `PLAINTEXT://localhost:${port},INTERNAL://localhost:29092`,
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP:
        'PLAINTEXT:PLAINTEXT,INTERNAL:PLAINTEXT,CONTROLLER:PLAINTEXT',
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: '1',
      KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: '0',
      KAFKA_HEAP_OPTS: '-Xms256m -Xmx512m',
    })
    .withWaitStrategy(Wait.forLogMessage(/Kafka Server started/))
    .start();
  return { container, broker: `localhost:${port}` };
}

const WAIT_LIMIT_MS = 20_000;

export async function waitUntil(condition: () => boolean | Promise<boolean>) {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (!(await condition())) {
    if (Date.now() > deadline) throw new Error(`Gave up waiting for: ${condition.toString()}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/** A mail server that delivers nothing and lists what it was sent. */
export async function startMailpit() {
  const container = await new GenericContainer(findImage('axllent/mailpit'))
    .withExposedPorts(1025, 8025)
    .withWaitStrategy(Wait.forHttp('/readyz', 8025))
    .start();
  const host = container.getHost();
  const searchUrl = `http://${host}:${container.getMappedPort(8025)}/api/v1/search`;
  const findEmails = async (to: string) => {
    const response = await fetch(`${searchUrl}?${new URLSearchParams({ query: `to:"${to}"` })}`);
    const { messages } = (await response.json()) as { messages: { ID: string; Subject: string }[] };
    return messages;
  };
  return { container, host, smtpPort: container.getMappedPort(1025), findEmails };
}
