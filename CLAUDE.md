# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Laravel Telescope is a debug assistant for the Laravel framework. It provides insight into requests, exceptions, log entries, database queries, queued jobs, mail, notifications, cache operations, scheduled tasks, variable dumps, and more.

## Common Commands

### Running Tests

```bash
# Run all tests
./vendor/bin/phpunit

# Run a single test file
./vendor/bin/phpunit tests/Watchers/QueryWatcherTest.php

# Run a specific test method
./vendor/bin/phpunit --filter testQueryIsRecorded
```

### Static Analysis

```bash
./vendor/bin/phpstan analyze
```

### Development Server

```bash
# Build assets and run migrations
composer build

# Serve the application (includes build)
composer serve
```

### Publishing Assets

```bash
./vendor/bin/testbench telescope:publish
```

## Architecture

### Core Components

**Telescope.php** (`src/Telescope.php`) - Central facade class that:
- Manages entry queues (`$entriesQueue`, `$updatesQueue`)
- Handles filtering callbacks (`$filterUsing`, `$filterBatchUsing`)
- Controls recording state (start/stop/pause)
- Uses traits: `AuthorizesRequests`, `ExtractsMailableTags`, `ListensForStorageOpportunities`, `RegistersWatchers`

**TelescopeServiceProvider** (`src/TelescopeServiceProvider.php`) - Bootstraps the package:
- Registers watchers and routes
- Publishes migrations, config, and provider stub
- Binds storage driver (database by default)

### Watchers System

Watchers (`src/Watchers/`) observe and record specific types of application events. Each watcher extends the abstract `Watcher` class and implements a `register($app)` method.

Available watchers:
- `BatchWatcher` - Job batches
- `CacheWatcher` - Cache operations
- `ClientRequestWatcher` - HTTP client requests
- `CommandWatcher` - Artisan commands
- `DumpWatcher` - Variable dumps
- `EventWatcher` - Events
- `ExceptionWatcher` - Exceptions
- `GateWatcher` - Authorization gates
- `JobWatcher` - Queued jobs
- `LogWatcher` - Log entries
- `MailWatcher` - Emails
- `ModelWatcher` - Eloquent operations
- `NotificationWatcher` - Notifications
- `QueryWatcher` - Database queries
- `RedisWatcher` - Redis commands
- `RequestWatcher` - HTTP requests
- `ScheduleWatcher` - Scheduled tasks
- `ViewWatcher` - View renders

### Storage Layer

**DatabaseEntriesRepository** (`src/Storage/DatabaseEntriesRepository.php`) - Implements `EntriesRepository` contract for database storage.

**EntryModel** (`src/Storage/EntryModel.php`) - Eloquent model for telescope entries.

### Entry Types

**IncomingEntry** (`src/IncomingEntry.php`) - Base entry class with UUID, type, content, and tags.

**EntryType** (`src/EntryType.php`) - Enum-like class defining entry type constants.

### HTTP Layer

Controllers in `src/Http/Controllers/` provide API endpoints for the Telescope frontend. Routes are defined in `routes/web.php`.

### Testing

Tests use Orchestra Testbench. The base test case (`tests/FeatureTestCase.php`) sets up an in-memory SQLite database and provides `loadTelescopeEntries()` for retrieving stored entries after test execution.

## Configuration

Configuration is in `config/telescope.php`. Key settings:
- `enabled` - Master switch
- `driver` - Storage driver (default: database)
- `watchers` - Array of watcher configurations with enable/disable and options
