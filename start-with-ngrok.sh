#!/bin/bash
# Quick script to start backend and ngrok together

echo "Starting AI Powered To-Do List Backend with ngrok..."
echo ""

# Check if PostgreSQL is running
echo "Checking PostgreSQL connection..."
psql -U postgres -c "SELECT 1" > /dev/null 2>&1

if [ $? -ne 0 ]; then
    echo "❌ PostgreSQL is not running!"
    echo "Please start PostgreSQL before running this script."
    exit 1
fi

echo "✅ PostgreSQL is running"
echo ""

# Start the backend server
echo "Starting Express server on port 4000..."
npm start &
SERVER_PID=$!

# Wait for server to start
sleep 3

# Check if server is running
if ! kill -0 $SERVER_PID 2>/dev/null; then
    echo "❌ Failed to start server"
    exit 1
fi

echo "✅ Server started (PID: $SERVER_PID)"
echo ""

# Start ngrok
echo "Starting ngrok tunnel..."
ngrok http 4000

# When ngrok exits, kill the server too
kill $SERVER_PID
