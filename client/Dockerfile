FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 5173

# O flag --host permite que a porta do Vite seja acessível fora do container
CMD ["npm", "run", "dev", "--", "--host"]