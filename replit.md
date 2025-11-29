# Overview

This is a real-time multiplayer card game built with Express.js and React, featuring WebSocket-based gameplay where players arrange cards into three piles and compete for the best hands. The application uses a monorepo structure with a TypeScript-based Express server handling WebSocket connections and game logic, while the React frontend provides an interactive gaming experience with 3D graphics support.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture

**Technology Stack**: React 18 with TypeScript, using Vite as the build tool and bundler.

**State Management**: Zustand is used for global state management with three primary stores:
- `useCardGame`: Manages WebSocket connections, game state, player data, and card hands
- `useGame`: Handles game phase transitions (ready, playing, ended)
- `useAudio`: Controls background music and sound effects with mute functionality

**UI Framework**: The application uses Radix UI components as a foundation, styled with Tailwind CSS. A comprehensive set of pre-built UI components is available in `client/src/components/ui/`, providing consistent design patterns across the application.

**3D Graphics**: React Three Fiber (`@react-three/fiber`) and Drei (`@react-three/drei`) are integrated for 3D rendering capabilities, with GLSL shader support via the `vite-plugin-glsl` plugin.

**Routing**: The application appears to use a single-page architecture with conditional rendering based on game state rather than traditional routing.

## Backend Architecture

**Server Framework**: Express.js running on Node.js with TypeScript, using ES modules (`"type": "module"`).

**WebSocket Implementation**: Uses the `ws` library for real-time bidirectional communication. The WebSocket server is mounted on the same HTTP server as Express at the `/ws` path.

**Game Logic Separation**: Core game mechanics are isolated in `shared/gameLogic.ts`, making the logic reusable between client and server. This includes:
- Deck creation and shuffling
- Card dealing and evaluation
- Hand ranking (three of a kind, straight flush, straight, high card)
- Round result calculations

**Session Management**: The codebase includes infrastructure for session handling with `express-session` and `connect-pg-simple`, though actual authentication appears minimal in the current implementation.

**Build Process**: Custom build script (`script/build.ts`) uses esbuild for server bundling and Vite for client bundling. The build process bundles specific dependencies (listed in an allowlist) to reduce syscalls and improve cold start performance.

## Data Storage

**Database**: PostgreSQL via Neon Database (`@neondatabase/serverless`) with Drizzle ORM for type-safe database queries.

**Schema Definition**: Database schema is defined in `shared/schema.ts` using Drizzle's schema builder with Zod integration for validation.

**Migration Strategy**: Drizzle Kit is configured for schema migrations with the `db:push` command, using the `migrations` directory for migration files.

**In-Memory Fallback**: A `MemStorage` class in `server/storage.ts` provides an in-memory implementation of the storage interface, useful for development or when database connectivity is not available.

**Game State Storage**: Real-time game state is managed in-memory on the server within the WebSocket handler (`server/gameServer.ts`) using a Map of game rooms. This state is not persisted to the database, as games are ephemeral.

## External Dependencies

**Database Service**: Neon Database (serverless PostgreSQL) accessed via `@neondatabase/serverless` driver. Connection configured through `DATABASE_URL` environment variable.

**UI Component Library**: Extensive use of Radix UI primitives for accessible, unstyled components including dialogs, dropdowns, popovers, tooltips, and form controls.

**Styling**: Tailwind CSS with custom configuration extending the base theme. Uses CSS variables for theming (light/dark mode support built into the configuration).

**3D Graphics Libraries**: 
- `@react-three/fiber`: React renderer for Three.js
- `@react-three/drei`: Helper components and abstractions for React Three Fiber
- `@react-three/postprocessing`: Post-processing effects for 3D scenes

**Build Tools**:
- Vite for frontend development and production builds
- esbuild for server bundling
- TypeScript compiler for type checking

**Development Tools**: 
- `@replit/vite-plugin-runtime-error-modal`: Custom Replit plugin for displaying runtime errors during development
- Vite's HMR (Hot Module Replacement) for fast refresh during development