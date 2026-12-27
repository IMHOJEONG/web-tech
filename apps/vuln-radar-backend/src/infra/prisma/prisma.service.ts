import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { resolveDirectDatabaseUrl } from './direct-connection';

interface PrismaLikeClient {
  $transaction<T>(
    task: (
      tx: Pick<
        PrismaLikeClient,
        | 'vulnerability'
        | 'watchMatch'
        | 'watchlistEntry'
        | 'advisory'
        | 'epssScore'
        | '$queryRaw'
      >,
    ) => Promise<T>,
    options: { isolationLevel: 'RepeatableRead' | 'ReadCommitted' },
  ): Promise<T>;
  $queryRaw<T>(query: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  $connect(): Promise<void>;
  $disconnect(): Promise<void>;
  vulnerability: {
    count: (args?: unknown) => Promise<number>;
    groupBy: (args: unknown) => Promise<
      Array<{
        priority: string;
        isKev: boolean;
        _count: { _all: number };
      }>
    >;
    findMany: (args?: unknown) => Promise<unknown[]>;
    findUnique: (args: unknown) => Promise<unknown | null>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  watchlistEntry: {
    findMany: (args?: unknown) => Promise<unknown[]>;
    create: (args: unknown) => Promise<unknown>;
    update: (args: unknown) => Promise<unknown>;
    delete: (args: unknown) => Promise<unknown>;
    findUnique: (args: unknown) => Promise<unknown | null>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  watchMatch: {
    deleteMany: (args: {
      where: { vulnerabilityCveId: string };
    }) => Promise<unknown>;
    createMany: (args: {
      data: Array<{
        vulnerabilityCveId: string;
        watchlistEntryId: string;
        matchedValue: string;
      }>;
    }) => Promise<{ count: number }>;
  };
  advisory: {
    findMany: (args?: unknown) => Promise<unknown[]>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  epssScore: {
    findMany: (args?: unknown) => Promise<unknown[]>;
    upsert: (args: unknown) => Promise<unknown>;
  };
  alert: {
    findMany: (args?: unknown) => Promise<unknown[]>;
  };
}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private client: PrismaLikeClient | null = null;
  private initialized = false;
  private enabled = Boolean(process.env.DATABASE_URL);

  async onModuleInit() {
    await this.ensureInitialized();
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }

  get isEnabled() {
    return this.enabled;
  }

  get isReady() {
    return this.client !== null;
  }

  async ensureInitialized() {
    if (this.initialized || !this.enabled) {
      return;
    }

    this.initialized = true;

    try {
      const generatedClientEntryUrl = pathToFileURL(
        join(process.cwd(), 'generated', 'prisma', 'index.js'),
      ).href;
      const prismaModule = await import(generatedClientEntryUrl);
      const adapter = new PrismaPg({
        connectionString: resolveDirectDatabaseUrl(),
      });
      const prismaClient = new prismaModule.PrismaClient({
        adapter,
      }) as PrismaLikeClient;

      await prismaClient.$connect();
      this.client = prismaClient;
    } catch (error) {
      this.client = null;
      this.logger.warn(
        `Prisma client initialization skipped: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
    }
  }

  async getClient() {
    await this.ensureInitialized();
    return this.client;
  }
}
