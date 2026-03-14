# Root Dockerfile for containerizing the frontend application
# Use Dockerfile.hardhat for Hardhat node container builds.

FROM node:20-alpine

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install

COPY frontend/ ./

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
