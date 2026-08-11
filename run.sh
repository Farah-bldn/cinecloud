#!/bin/bash

echo "🚀 Début du déploiement de Ciné-Cloud..."

# 1. Connexion au Docker de Minikube
echo "🐳 Connexion à Minikube Docker env..."
eval $(minikube docker-env)

# 2. Nettoyage des vieilles images (pour sauver ton disque dur !)
echo "🧹 Nettoyage des anciennes images Docker..."
docker image prune -f

# 3. Build des images
echo "📦 Build de l'image Backend..."
docker build -t opscii-backend:latest ./backend
echo "📦 Build de l'image Frontend..."
docker build -t opscii-frontend:latest ./frontend

# 4. Application de toute l'infrastructure Kubernetes en un coup
echo "☸️ Déploiement K8s (ConfigMaps, Secrets, DB, Backend, Frontend)..."
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/kafka-k8s.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/frontend.yaml
kubectl apply -f k8s/ingress.yaml

# 5. Redémarrage pour prendre en compte le nouveau code
echo "🔄 Redémarrage des Pods Front et Back..."
kubectl delete pod -l app=backend
kubectl delete pod -l app=frontend

echo "✅ Déploiement terminé avec succès !"
echo "🌐 Voici l'URL pour accéder à ton application :"
minikube service frontend-service --url 
