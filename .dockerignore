FROM node:20-bullseye

# Set working directory
WORKDIR /app

# Install dependencies first
COPY package*.json ./
RUN npm install

# Copy project files
COPY . .

# Compile contracts
RUN npx hardhat compile

# Default command: run tests
CMD ["npx", "hardhat", "test"]
