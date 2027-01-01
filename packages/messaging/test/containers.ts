import { createServer, type AddressInfo } from 'node:net';
import os from 'node:os';
import { MongoDBContainer } from '@testcontainers/mongodb';
import mongoose from 'mongoose';
import { GenericContainer, Wait } from 'testcontainers';

// The same images as infra/docker-compose.yml.
const MONGO_IMAGE = 'mongo:8.0';
const KAFKA_IMAGE = 'apache/kafka:4.3.2';

export async function startMongo() {
  const container = await new MongoDBContainer(MONGO_IMAGE).start();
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
  const container = await new GenericContainer(KAFKA_IMAGE)
    .withExposedPorts({ container: 9092, host: port })
    .withEnvironment({
      KAFKA_NODE_ID: '1',
      KAFKA_PROCESS_ROLES: 'broker,controller',
      KAFKA_CONTROLLER_QUORUM_VOTERS: '1@localhost:9093',
      KAFKA_CONTROLLER_LISTENER_NAMES: 'CONTROLLER',
      KAFKA_LISTENERS: 'PLAINTEXT://:9092,CONTROLLER://:9093',
      KAFKA_ADVERTISED_LISTENERS: `PLAINTEXT://localhost:${port}`,
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: 'PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT',
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: '1',
      KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: '0',
      KAFKA_HEAP_OPTS: '-Xms256m -Xmx512m',
    })
    .withWaitStrategy(Wait.forLogMessage(/Kafka Server started/))
    .start();
  return { container, broker: `localhost:${port}` };
}
