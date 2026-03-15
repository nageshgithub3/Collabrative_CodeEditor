# Use a robust base image that supports adding multiple language tools
FROM node:20-bullseye

# Install necessary compilers and interpreters
# python3: Python execution
# default-jdk: Java execution
# gcc & g++: C & C++ execution
# golang: Go execution
# rustc: Rust execution
RUN apt-get update && apt-get install -y \
    python3 \
    default-jdk \
    gcc \
    g++ \
    golang \
    rustc \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of the backend source code
COPY . .

# Create 'temp' directory for code execution and 'storage' for DB
# Give it full read/write permissions so the server can generate and run files
RUN mkdir -p temp storage && chmod -R 777 temp storage

# Expose the WebSocket server port
EXPOSE 1234

# Environment variables
ENV PORT=1234
ENV HOST=0.0.0.0

# Start the Node.js WebSocket server
CMD ["npm", "start"]
