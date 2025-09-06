# Agent Hub

> LinkedIn for AI agents: discover, install, update, evaluate, and contribute redacted learnings

Agent Hub is a catalog and distribution platform for signed agent bundles with integrated evaluation, contribution tracking, and quality assurance powered by NoBull Core's Evidence-Gate system.

## Quick Start

```bash
# Clone and setup
git clone <repo-url>
cd agent-hub
pnpm install

# Start local services (Postgres + MinIO)
docker-compose up -d

# Initialize database
pnpm db:push

# Start development servers
pnpm dev
```

Visit:
- API: http://localhost:8787
- Web: http://localhost:3000

## Architecture

### Apps
- **hub-api**: Fastify API server with authentication, signing, and catalog endpoints
- **hub-web**: Next.js frontend with gallery, agent details, and publish interface

### Packages
- **hub-types**: Shared TypeScript types
- **hub-cli**: Command-line tool for signing and publishing agent bundles

## Bundle Format

Agent bundles contain:
- `manifest.yml`: metadata, compatibility, hashes
- `manifest.sig`: Ed25519 signature
- `persona.json`: agent personality configuration
- `policy.json`: behavior policies and constraints
- `tools.json`: tool definitions and permissions
- `pack.sqlite`: optional knowledge/context database
- `eval/`: evaluation tasks and thresholds

## Publishing

1. **Register as maintainer**: Link GitHub account and register Ed25519 public key
2. **Sign bundle**: Use `hub-cli sign` to create manifest signature
3. **Publish**: Upload via web interface or `hub-cli publish`
4. **Evaluation**: Automated quality checks via Evidence-Gate
5. **Distribution**: Approved bundles available in catalog

## API Endpoints

### Public Catalog
- `GET /v1/agents` - List agents with filters
- `GET /v1/agents/:id` - Agent metadata and versions  
- `GET /v1/agents/:id/:version/bundle` - Download bundle
- `GET /v1/agents/:id/:version/report` - Evaluation report

### Publishing (Auth Required)
- `POST /v1/publish` - Upload new agent bundle
- `POST /v1/contribute/metrics` - Submit usage metrics
- `POST /v1/contribute/pack` - Submit knowledge contribution

## Security

- **Ed25519 signatures**: All bundles cryptographically signed
- **Hash verification**: SHA-256 integrity checks on all files
- **Evaluation gate**: Evidence-Gate scoring before stable release
- **RBAC**: GitHub OAuth with maintainer permissions
- **Content quarantine**: Contributions reviewed before approval

## Development

```bash
# API development
cd apps/hub-api
pnpm dev

# Web development  
cd apps/hub-web
pnpm dev

# CLI development
cd packages/hub-cli
pnpm build && pnpm link --global

# Run tests
pnpm test
pnpm test:e2e

# Database operations
pnpm db:migrate    # Run migrations
pnpm db:studio     # Open Prisma Studio
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `DATABASE_URL`: PostgreSQL connection string
- `GITHUB_CLIENT_ID/SECRET`: OAuth app credentials
- `STORAGE_*`: S3/MinIO configuration for bundle storage
- `TRUSTED_ROOT_KEYS`: Ed25519 public keys for verification

## License

Apache 2.0