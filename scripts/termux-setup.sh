#!/data/data/com.termux/files/usr/bin/bash
set -e
echo "=== Setting up AI Assistant Mobile & Termux Automation ==="
pkg update -y
pkg install -y nodejs-lts termux-api
npm install
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i 's/ENABLE_TERMUX_AUTOMATION=false/ENABLE_TERMUX_AUTOMATION=true/' .env
  echo "Created .env with ENABLE_TERMUX_AUTOMATION=true. Add your free GEMINI_API_KEY!"
fi
echo "Setup complete! Install the 'Termux:API' app from F-Droid/Play Store, then run: npm start"
