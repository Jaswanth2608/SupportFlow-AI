#!/bin/bash
# Start server, wait for it, run tests, then stop it.

cd "$(dirname "$0")"

# Start server in background
PORT=3001 node src/server.js &
SERVER_PID=$!
echo "Server PID: $SERVER_PID"

# Wait for server to be ready
for i in $(seq 1 15); do
  if curl -s http://localhost:3001/api/health > /dev/null 2>&1; then
    echo "Server is ready after ${i}s"
    break
  fi
  sleep 1
done

# Run verification tests
echo ""
echo "Running verification tests..."
echo "============================="
node test-verification.mjs
TEST_EXIT=$?

# Stop server
kill $SERVER_PID 2>/dev/null
wait $SERVER_PID 2>/dev/null
echo ""
echo "Server stopped."

exit $TEST_EXIT
