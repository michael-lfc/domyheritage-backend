#!/bin/bash
# set -e  # Exit immediately if a command exits with a non-zero status

# # Define deployment directory
# APP_DIR="/home/ec2-user/Heritage-Haven-Backend"
# PROTECTED_FILES=(
#   ".env"           # Symlink to /etc/heritage-haven/.env
# )

# echo "Cleaning up existing files in $APP_DIR"

# # Remove all existing files except .env (if needed)
# find $APP_DIR -mindepth 1 ! -name ".env" -exec rm -rf {} +

# echo "Cleanup completed successfully."

# #Define deployment directory
# DEPLOY_DIR="/home/ec2-user/Heritage-Haven-Backend"

# echo "🧹 Cleaning up old deployment files..." | tee -a /tmp/cleanup.log


DEPLOY_DIR="/home/ec2-user/Heritage-Haven-Backend"

echo "🧹 Cleaning up old deployment files..." | tee -a /tmp/cleanup.log

# Ensure the directory exists before deleting
if [ -d "$DEPLOY_DIR" ]; then
    sudo rm -rf "$DEPLOY_DIR"/* "$DEPLOY_DIR"/.??*
    echo "✅ Old deployment files removed." | tee -a /tmp/cleanup.log
else
    echo "⚠️ Deployment directory does not exist. Skipping cleanup." | tee -a /tmp/cleanup.log
fi
