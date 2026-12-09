#!/usr/bin/env bash
# Usage: PROJECT_ID=my-proj REGION=asia-south1 ./cloudrun.sh   (after creating the secrets, see README)
set -euo pipefail
: "${PROJECT_ID:?set PROJECT_ID}"; REGION="${REGION:-asia-south1}"; SERVICE=retrace
gcloud config set project "$PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
gcloud run deploy "$SERVICE" --source . --region "$REGION" --allow-unauthenticated \
  --port 8080 --memory 512Mi --cpu 1 --min-instances 0 --max-instances 5 --timeout 120 \
  --set-env-vars NODE_ENV=production \
  --set-secrets MONGODB_URI=MONGODB_URI:latest,JWT_SECRET=JWT_SECRET:latest,OTP_SECRET=OTP_SECRET:latest,GEMINI_API_KEY=GEMINI_API_KEY:latest,CLOUDINARY_CLOUD_NAME=CLOUDINARY_CLOUD_NAME:latest,CLOUDINARY_API_KEY=CLOUDINARY_API_KEY:latest,CLOUDINARY_API_SECRET=CLOUDINARY_API_SECRET:latest
gcloud run services describe "$SERVICE" --region "$REGION" --format 'value(status.url)'
