from node:24-alpine

workdir /app

copy package.json package.json

run npm install

copy . .

run npm run build

expose 3000

cmd ["node", "dist/index.js"]