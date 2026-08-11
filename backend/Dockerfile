# On part d'un Linux tout neuf avec Python
FROM python:3.11-slim

# On crée un dossier de travail
WORKDIR /app

# On copie notre liste de courses
COPY requirements.txt .

# On installe les outils (on rajoute libpq-dev pour que psycopg2 s'installe bien)
RUN apt-get update && apt-get install -y libpq-dev gcc && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir -r requirements.txt

# On copie tout le reste du code
COPY . .

# On ouvre le port 8000
EXPOSE 8000

# La commande pour démarrer
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
