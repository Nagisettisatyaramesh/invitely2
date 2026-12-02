BINARY_NAME := invitely-api
BUILD_DIR := ./bin
CMD_DIR := ./cmd/openrsvp
CGO_ENABLED := 1

.PHONY: all build dev test clean lint lint-routes

all: lint test build

build:
	@echo "Building $(BINARY_NAME)..."
	CGO_ENABLED=$(CGO_ENABLED) go build -ldflags="-s -w" -o $(BUILD_DIR)/$(BINARY_NAME) $(CMD_DIR)

dev:
	@echo "Running in development mode..."
	CGO_ENABLED=$(CGO_ENABLED) go run $(CMD_DIR)

test:
	@echo "Running tests..."
	CGO_ENABLED=$(CGO_ENABLED) go test ./... -v -race

clean:
	@echo "Cleaning build artifacts..."
	rm -rf $(BUILD_DIR)
	rm -rf internal/server/frontend
	rm -f openrsvp.db

lint:
	@echo "Running linter..."
	golangci-lint run ./...

lint-routes:
	@./scripts/lint-api-routes.sh
