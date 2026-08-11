# On part d'un Linux avec Node.js préinstallé
FROM node:20-alpine

# On crée le dossier de travail
WORKDIR /app

# On copie les fichiers de configuration des paquets
COPY package.json package-lock.json* ./

# On installe les dépendances
RUN npm install

# On copie tout le reste du code
COPY . .

# On ouvre le port 5173 (celui de Vite/React)
EXPOSE 5173

# La commande pour démarrer le site web en ouvrant l'accès vers l'extérieur
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
