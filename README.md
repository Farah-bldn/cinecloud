# 🎬 Ciné-Cloud : Plateforme Cinématographique Intelligente

**Ciné-Cloud** est une application web moderne de catalogue de films, conçue pour être scalable, performante et bilingue. Ce projet démontre l'intégration d'une architecture micro-services complète, de la donnée brute au déploiement orchestré sous Kubernetes.

---

## 🌟 Fonctionnalités Clés
* **Catalogue Dynamique** : Consommation en temps réel de l'API TMDB avec normalisation des données.
* **Optimisation par Cache** : Implémentation de **Redis** (Stratégie Cache-Aside) pour des recherches instantanées.
* **Gestion Utilisateur** : Système d'authentification et favoris persistants via **PostgreSQL**.
* **Architecture Événementielle** : Journalisation asynchrone des activités utilisateur via **Apache Kafka**.
* **Expérience Utilisateur (UX)** : Mode sombre, pagination fluide ("Load More"), bouton "Retour en haut" et interface bilingue dynamique (FR/EN).

---

## 🛠️ Stack Technique
* **Frontend** : React.js (Vite) + CSS3 Modern Design
* **Backend** : FastAPI (Python 3.11)
* **Bases de données** : PostgreSQL (SQL) & Redis (NoSQL Cache)
* **Message Broker** : Apache Kafka
* **Infrastructure** : Docker & Kubernetes (Minikube)
* **CI/CD** : GitLab CI utilisant Kaniko pour des builds sécurisés.

---

## 📂 Structure du Projet
```text
.
├── backend/            # API FastAPI et logique métier (Kafka/Redis)
├── frontend/           # Application React et gestion de la traduction
├── k8s/                # Manifestes Kubernetes (Deployments, Services, Ingress...)
├── .gitlab-ci.yml      # Pipeline CI/CD automatisé (Build Kaniko)
└── run.sh              # Script d'automatisation du déploiement
```

## 🚀 Installation et Déploiement
### 1. Prérequis
* **Minikube** installé et démarré.
* L'addon **Ingress** activé : 
```bash
minikube addons enable ingress
```

### 2. Configuration du domaine local (Crucial)

Comme l'application utilise un **Ingress Controller** pour simuler un environnement de production, vous devez mapper l'IP de votre cluster au nom de domaine local dans votre système :

**A. Récupérez l'IP de votre Minikube :**
```bash
minikube ip
```
**B. Ajoutez cette IP dans votre fichier /etc/hosts (nécessite les droits sudo) :**

```Bash

# Ouvrez le fichier avec : 
sudo nano /etc/hosts

# Ajoutez la ligne suivante en bas du fichier (remplacez par votre IP réelle affichée par minikube ip) :
192.168.49.2  cinecloud.local
```
### 3. Lancement automatique

Exécutez le script à la racine du projet pour tout déployer (Build automatique des images Docker et déploiement des manifests K8s) :

```bash
# Donner les droits d'exécution au script
chmod +x run.sh

# Lancer le déploiement complet
./run.sh
```
---

### 4. Alternative : tout lancer dans GitHub Codespaces (rien à installer)

1. Créez un secret `TMDB_TOKEN` dans *GitHub > Settings > Codespaces > Secrets* (avec accès à ce dépôt).
2. Sur la page du dépôt : **Code > Codespaces > Create codespace on main**.
3. Dans le terminal du Codespace :
   ```bash
   bash .devcontainer/start.sh
   ```
4. Onglet **Ports** : passez le port `8000` en *Public*, puis ouvrez le port `5173`.

Cette variante utilise `docker-compose.yml` (PostgreSQL, Kafka, Redis, API, frontend) et non Kubernetes.

---

## 🛑 Arrêt et Nettoyage

Pour arrêter l'application et libérer les ressources du cluster, vous pouvez utiliser les commandes suivantes :

1. **Supprimer les ressources Kubernetes** :
```bash
kubectl delete -f k8s/
```
2. **Arrêter Minikube proprement** :

```bash 
minikube stop
```


---

## 🌐 Accès à l'application

Une fois le déploiement terminé et les Pods en état **Running**, l'application est accessible uniquement via cette URL dans votre navigateur :

👉 **[http://cinecloud.local/](http://cinecloud.local/)**

---

## 👥 Auteurs
* **Farah Belaidouni**
* **Nehir Yuksekkaya**


---

## English summary

**Ciné-Cloud** is a bilingual (FR/EN) film catalogue platform built as a complete micro-services architecture, from raw data to orchestrated deployment on Kubernetes.

- Real-time film catalogue powered by the **TMDB API**
- **Redis** cache-aside strategy for instant searches
- Authentication and persistent favourites in **PostgreSQL**
- Asynchronous user-activity logging with **Apache Kafka**
- Dark mode, "Load More" pagination, back-to-top button, dynamic FR/EN interface

### Architecture

| Layer | Technology |
|---|---|
| Frontend | React (Vite) + CSS3 |
| Backend | FastAPI (Python 3.11) |
| Database | PostgreSQL |
| Cache | Redis (cache-aside) |
| Events | Apache Kafka |
| Infrastructure | Docker & Kubernetes (Minikube) |
| CI/CD | GitLab CI with Kaniko |

**Authors:** Farah Belaidouni & Nehir Yuksekkaya
