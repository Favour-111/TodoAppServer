@echo off
REM Quick script to start backend with ngrok on Windows

echo Starting AI Powered To-Do List Backend with ngrok...
echo.

REM Check if ngrok is installed
ngrok --version >nul 2>&1
if errorlevel 1 (
    echo ngrok is not installed or not in PATH
    echo Install it with: npm install -g ngrok
    exit /b 1
)

echo ✅ ngrok is installed
echo.

REM Start the backend server
echo Starting Express server on port 4000...
start "API Server" cmd /k npm start

REM Wait for server to start
timeout /t 3 /nobreak

echo ✅ Server started
echo.

REM Start ngrok
echo Starting ngrok tunnel...
echo Copy the HTTPS URL and set it as EXPO_PUBLIC_API_URL in frontend/.env
echo.
ngrok http 4000
