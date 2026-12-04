.PHONY: help setup install install-frontend install-orchestrator install-dictation dev start start-frontend start-backend start-orchestrator start-orchestrator-worker build lint lint-orchestrator format test test-e2e test-orchestrator typecheck verify audit migrate-orchestrator seed-profile-delivery seed-book-project seed-academy ingest-canon release-book release-book-v3 test-book-release book-complete preview-book-complete release-book-complete orchestrator-services-up orchestrator-services-down

PYTHON ?= python3
#: Whose canon and graph the local stack serves.
OWNER ?= henok
BOOK_MANUSCRIPT ?= docs/blueprint/DOT-Book-One-Digital-Edition-v3.docx
BOOK_PYTHON ?= .venv/bin/python
PANDOC ?= pandoc
COMPLETE_BOOK ?= docs/blueprint/book-one-complete/v4-working/v4.8-review/DOT-Complete-Book-One-v4.8-Review
COMPLETE_RELEASE ?= /tmp/dot-book-one-v4-preview
BOOK_V5 := docs/blueprint/book-one-complete/v5-working/proof/DOT-Book-One-Version-5-Review
BOOK_V5_CANDIDATE := docs/blueprint/book-one-complete/v5-working/release-candidate/DOT-Book-One-Complete-Edition-v5
BOOK_V5_WEB_STAGE ?= /tmp/dot-book-one-v5-release-stage
RELEASE_DATE ?=

.PHONY: book-v5 book-v5-web book-v5-candidate stage-book-v5 release-book-v5

help:
	@echo "Available targets:"
	@echo "  make setup             Bootstrap local dev tools, deps, env files, and infra"
	@echo "  INSTALL_GCLOUD=1 make setup Include optional Google Cloud CLI tooling"
	@echo "  make install           Install frontend and orchestrator dependencies"
	@echo "  make install-orchestrator Install FastAPI orchestrator dependencies"
	@echo "  make install-dictation Install the optional local dictation engine"
	@echo "  make dev               Start the full local stack (infra + APIs + worker + frontend)"
	@echo "  make start             Alias of make dev"
	@echo "  make start-frontend    Start frontend only"
	@echo "  make start-backend     Alias of make start-orchestrator"
	@echo "  make start-orchestrator Start FastAPI orchestrator only"
	@echo "  make start-orchestrator-worker Start Dramatiq orchestrator worker"
	@echo "  make orchestrator-services-up Start local Postgres, Redis, and MinIO"
	@echo "  make orchestrator-services-down Stop local orchestrator services"
	@echo "  make migrate-orchestrator Apply orchestrator migrations"
	@echo "  make seed-profile-delivery Seed one published profile delivery release"
	@echo "  make seed-book-project    Seed Book One as a studio project"
	@echo "  make seed-academy         Seed DOT Academy as institution kernel space 1"
	@echo "  make ingest-canon      Load Book One so the copilot can cite it"
	@echo "  make release-book      Seal the reviewed v5 candidate locally (RELEASE_DATE=YYYY-MM-DD)"
	@echo "  make release-book-v3   Rebuild the frozen v3 reading units (history only)"
	@echo "  make test-book-release Verify every Book One artifact matches the DOCX"
	@echo "  make book-complete     Build the v4.8 Complete Edition (line edit, depth layer, print design)"
	@echo "  make preview-book-complete Derive the digital reading units from it (COMPLETE_RELEASE=dir)"
	@echo "  make book-v5           Build the illustrated version 5 Word/PDF review proof"
	@echo "  make book-v5-web       Derive the local version 5 reader preview (PANDOC=path)"
	@echo "  make book-v5-candidate Build final-labelled v5 Word/PDF for review; does not publish"
	@echo "  make stage-book-v5     Stage canonical v5 web pages (RELEASE_DATE=YYYY-MM-DD)"
	@echo "  make release-book-v5   Seal the candidate and mirror its PDF; does not deploy"
	@echo "  make release-book-complete Alias of release-book-v5"
	@echo "  make test-orchestrator Test FastAPI orchestrator"
	@echo "  make build             Build frontend"
	@echo "  make lint              Lint frontend"
	@echo "  make typecheck         Typecheck frontend"
	@echo "  make test              Test frontend"
	@echo "  make test-e2e          Browser tests (Playwright)"
	@echo "  make verify            Run every gate (lint, types, tests, build, backend)"
	@echo "  make format            Autoformat frontend and backend"
	@echo "  make audit             Dependency vulnerability audit"

setup:
	bash ./scripts/setup-dev.sh

install: install-frontend install-orchestrator

install-frontend:
	pnpm --dir frontend install

install-orchestrator:
	$(PYTHON) -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 12) else "Python 3.12+ is required; run make setup")'
	$(PYTHON) -m venv .venv
	./.venv/bin/python3 -m pip install -r backend/orchestrator/requirements.txt

# Optional private speech-to-text for the steward; audio stays on this machine.
install-dictation:
	@test -x ./.venv/bin/python3 || { echo "Run make install-orchestrator first"; exit 1; }
	./.venv/bin/python3 -m pip install -r backend/orchestrator/requirements-dictation.txt

dev:
	./scripts/dev-stack.sh

start: dev

start-frontend:
	pnpm --dir frontend dev

start-backend: start-orchestrator

start-orchestrator:
	cd backend/orchestrator && ../../.venv/bin/python3 -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

start-orchestrator-worker:
	cd backend/orchestrator && ../../.venv/bin/python3 -m dramatiq app.workers.tasks

orchestrator-services-up:
	docker compose -f docker-compose.orchestrator.yml up -d

orchestrator-services-down:
	docker compose -f docker-compose.orchestrator.yml down

migrate-orchestrator:
	cd backend/orchestrator && ../../.venv/bin/alembic upgrade head

seed-profile-delivery:
	cd backend/orchestrator && ../../.venv/bin/python3 scripts/seed_profile_delivery.py

seed-book-project:
	cd backend/orchestrator && ../../.venv/bin/python3 scripts/seed_book_project.py

# An institution is a row plus a policy, never a codepath (ADR-0032). Idempotent.
seed-academy:
	cd backend/orchestrator && ../../.venv/bin/python3 scripts/seed_academy_space.py

# Released canon becomes citable by the twin (ADR-0017). Safe to re-run.
ingest-canon:
	cd backend/orchestrator && ../../.venv/bin/python3 scripts/ingest_canon.py --owner $(OWNER)

# The Word manuscript is the only editorial source. Pandoc derives the web
# sections and LibreOffice derives the public PDF; both tools must be explicit
# so a release cannot quietly fall back to stale generated files.
# Earlier editions remain immutable history. The v5 release is cut from an
# already reviewed candidate; publication never silently rebuilds its prose.
release-book: release-book-v5

release-book-v3:
	$(PYTHON) scripts/import_dot_book.py --input $(BOOK_MANUSCRIPT) --skip-artifacts --output frontend/public/publications/henok/digital-organism-theory/v3

test-book-release:
	$(PYTHON) scripts/test_book_v5_release.py
	pnpm --dir frontend exec vitest run src/content/publications/dotBookOne.release.test.ts

# Historical working proofs remain available (ADR-0036). Keep their output
# outside the immutable v4 and v5 release directories.
book-complete:
	$(BOOK_PYTHON) scripts/build_book_v48.py --render

preview-book-complete:
	$(BOOK_PYTHON) scripts/import_dot_book_v4.py --input $(COMPLETE_BOOK).docx --output $(COMPLETE_RELEASE) --pandoc $(PANDOC)

# Review artifacts only: no public files, current-edition pointers, or canon writes.
book-v5:
	$(BOOK_PYTHON) scripts/build_book_v5.py --render

book-v5-web:
	$(BOOK_PYTHON) scripts/import_dot_book_v5.py --input $(BOOK_V5).docx --pdf $(BOOK_V5).pdf --pandoc $(PANDOC)

book-v5-candidate:
	$(BOOK_PYTHON) scripts/build_book_v5.py --release --render

stage-book-v5:
	@test -n "$(RELEASE_DATE)" || (echo "Set RELEASE_DATE=YYYY-MM-DD for the reviewed edition" && exit 1)
	$(BOOK_PYTHON) scripts/import_dot_book_v5.py --release --release-date "$(RELEASE_DATE)" --input $(BOOK_V5_CANDIDATE).docx --pdf $(BOOK_V5_CANDIDATE).pdf --output $(BOOK_V5_WEB_STAGE) --pandoc $(PANDOC)

release-book-v5: stage-book-v5
	$(BOOK_PYTHON) scripts/promote_book_v5.py --input $(BOOK_V5_CANDIDATE).docx --pdf $(BOOK_V5_CANDIDATE).pdf --web $(BOOK_V5_WEB_STAGE)
	$(MAKE) test-book-release

release-book-complete: release-book-v5

build:
	pnpm --dir frontend build

lint:
	pnpm --dir frontend lint

typecheck:
	pnpm --dir frontend exec tsc --noEmit

test:
	$(PYTHON) scripts/test_book_v5_release.py
	pnpm --dir frontend exec vitest run

# Browser-level checks: the rendered document, not the source. Needs a one-time
# `pnpm --dir frontend test:e2e:install` for the Chromium binary.
test-e2e:
	pnpm --dir frontend exec playwright test

# The definition of done. Agents and humans run the same gate.
verify: lint typecheck test build test-e2e lint-orchestrator test-orchestrator
	@echo "All gates passed."

# Audit the installed backend used by verify, including its transitive packages.
# Failures must remain visible to release automation.
audit:
	pnpm --dir frontend audit --audit-level high
	./.venv/bin/python3 -m pip_audit --local

lint-orchestrator:
	cd backend/orchestrator && ../../.venv/bin/ruff check app migrations
	cd backend/orchestrator && ../../.venv/bin/ruff format --check app migrations

format:
	pnpm --dir frontend exec eslint . --fix
	cd backend/orchestrator && ../../.venv/bin/ruff check app migrations --fix
	cd backend/orchestrator && ../../.venv/bin/ruff format app migrations

test-orchestrator:
	cd backend/orchestrator && ../../.venv/bin/pytest
