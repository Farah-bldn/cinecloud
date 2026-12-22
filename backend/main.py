from fastapi import FastAPI, Query, Request, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os
import requests
from pathlib import Path
import json
from datetime import datetime, timedelta
import urllib3
import psycopg2
import jwt
from passlib.context import CryptContext
from pydantic import BaseModel
import asyncio
from aiokafka import AIOKafkaProducer
import redis

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)
load_dotenv()

app = FastAPI()

# --- CONFIG SÉCURITÉ ---
SECRET_KEY = "cle_super_secrete_opscii"
ALGORITHM = "HS256"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# --- CONFIG KAFKA ---
KAFKA_BOOTSTRAP_SERVERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
KAFKA_TOPIC = "movie_logs"

# --- MODÈLES ---
class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TMDB_TOKEN = os.getenv("TMDB_TOKEN", "").strip()
TMDB_BASE = "https://api.themoviedb.org/3"
TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w500" 

BASE_DIR = Path(__file__).parent
EXPORT_DIR = BASE_DIR / "exports"
EXPORT_DIR.mkdir(exist_ok=True)

# --- GESTION POSTGRESQL (Robuste pour Kubernetes) ---
def get_db_connection():
    conn = psycopg2.connect(
        host="postgres",
        port="5432",
        database="cinecloud",
        user="monuser",
        password="monmdp"
    )
    conn.autocommit = True
    return conn

# Création des tables au démarrage (si PostgreSQL est prêt)
try:
    init_conn = get_db_connection()
    init_cursor = init_conn.cursor()
    init_cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL
        )
    """)
    init_cursor.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id SERIAL PRIMARY KEY,
            tmdb_id INT,
            title VARCHAR(255),
            year VARCHAR(10),
            description TEXT,
            image_url TEXT,
            user_id INTEGER REFERENCES users(id)
        )
    """)
    init_cursor.close()
    init_conn.close()
    print("✅ PostgreSQL connecté et tables vérifiées !")
except Exception as e:
    print("⚠️ PostgreSQL pas encore prêt au démarrage, mais sera réessayé lors des requêtes :", e)

# --- CONNEXION REDIS (CACHE) ---
try:
    redis_client = redis.Redis(host=os.getenv("REDIS_HOST", "redis"), port=6379, db=0, decode_responses=True)
    redis_client.ping()
    print("✅ Redis connecté !")
except Exception as e:
    print("❌ Erreur Redis:", e)
    redis_client = None
    
# --- LOGIQUE KAFKA ---
async def log_to_kafka(event_type: str, data: dict):
    try:
        producer = AIOKafkaProducer(
            bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
            value_serializer=lambda v: json.dumps(v).encode('utf-8')
        )
        await producer.start()
        try:
            data["timestamp"] = datetime.now().isoformat()
            data["event_type"] = event_type
            await producer.send_and_wait(KAFKA_TOPIC, data)
            print(f"📡 Kafka Log: {event_type}")
        finally:
            await producer.stop()
    except Exception as e:
        print(f"⚠️ Kafka Error: {e}")

# --- FONCTIONS UTILITAIRES ---
def tmdb_get(path: str, params: dict | None = None) -> dict:
    if not TMDB_TOKEN:
        raise RuntimeError("TMDB_TOKEN manquant")
        
    cache_key = f"tmdb:{path}:{json.dumps(params or {}, sort_keys=True)}"

    if redis_client:
        try:
            cached_data = redis_client.get(cache_key)
            if cached_data:
                print(f"⚡ CACHE HIT (Ultra rapide) pour: {path}")
                return json.loads(cached_data)
        except Exception as e:
            print("Erreur lecture cache:", e)

    url = f"{TMDB_BASE}{path}"
    headers = {"Authorization": f"Bearer {TMDB_TOKEN}", "accept": "application/json"}
    r = requests.get(url, headers=headers, params=params, timeout=15, verify=False)
    r.raise_for_status()
    data = r.json()

    if redis_client:
        try:
            redis_client.setex(cache_key, 3600, json.dumps(data))
            print(f"💾 CACHE MISS (Sauvegardé dans Redis) pour: {path}")
        except Exception as e:
            print("Erreur écriture cache:", e)

    return data

def normalize_tmdb_movie(m: dict) -> dict:
    poster_path = m.get("poster_path") 
    image_url = f"{TMDB_IMG_BASE}{poster_path}" if poster_path else ""
    return {
        "title": m.get("title") or m.get("name") or "Sans titre",
        "director": "N/A", 
        "description": m.get("overview") or "",
        "image_url": image_url,
        "year": (m.get("release_date") or "")[:4],
        "tmdb_id": m.get("id"),
    }

def get_current_user_id(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Non connecté")
    token = auth_header.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload.get("user_id")
    except Exception:
        raise HTTPException(status_code=401, detail="Token invalide")

# --- ROUTES ---
@app.get("/hello")
def hello():
    return {"message": "CineCloud API is live"}

@app.get("/genres")
def get_genres():
    data = tmdb_get("/genre/movie/list", params={"language": "fr-FR"})
    return data.get("genres", [])

@app.get("/movies")
async def get_movies(limit: int | None = Query(default=12, ge=1, le=50), genre: str | None = None, page: int = 1):
    params = {"language": "fr-FR", "page": page}
    if genre:
        params["with_genres"] = genre
        data = tmdb_get("/discover/movie", params=params)
    else:
        data = tmdb_get("/movie/popular", params=params)
        
    movies = [normalize_tmdb_movie(m) for m in data.get("results", [])]
    return movies[:limit]

@app.get("/search")
async def search_movies(q: str, background_tasks: BackgroundTasks, limit: int = 12, page: int = 1):
    data = tmdb_get("/search/movie", params={"language": "fr-FR", "query": q, "page": page})
    movies = [normalize_tmdb_movie(m) for m in data.get("results", [])]
    
    background_tasks.add_task(log_to_kafka, "movie_search", {"query": q, "count": len(movies), "page": page})
    return movies[:limit]

@app.get("/movies/{movie_id}")
async def get_movie_details(movie_id: int):
    data = tmdb_get(f"/movie/{movie_id}", params={"language": "fr-FR", "append_to_response": "credits"})
    
    poster_path = data.get("poster_path")
    backdrop_path = data.get("backdrop_path")
    
    movie_detail = {
        "tmdb_id": data.get("id"),
        "title": data.get("title") or data.get("name") or "Sans titre",
        "description": data.get("overview") or "Aucune description disponible pour le moment.",
        "year": (data.get("release_date") or "")[:4],
        "image_url": f"{TMDB_IMG_BASE}{poster_path}" if poster_path else "",
        "backdrop_url": f"https://image.tmdb.org/t/p/original{backdrop_path}" if backdrop_path else "",
        "rating": round(data.get("vote_average", 0), 1),
        "genres": [g["name"] for g in data.get("genres", [])],
        "cast": [actor["name"] for actor in data.get("credits", {}).get("cast", [])[:6]]
    }
    return movie_detail

@app.get("/movies/{movie_id}/similar")
async def get_similar_movies(movie_id: int, limit: int = 6):
    data = tmdb_get(f"/movie/{movie_id}/similar", params={"language": "fr-FR", "page": 1})
    movies = [normalize_tmdb_movie(m) for m in data.get("results", [])]
    return movies[:limit]

@app.post("/register")
def register(user: UserCreate):
    hashed_password = pwd_context.hash(user.password)
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("INSERT INTO users (username, password_hash) VALUES (%s, %s)", (user.username, hashed_password))
        return {"message": "Utilisateur créé !"}
    except Exception as e:
        print(f"Erreur DB Inscription: {e}")
        return {"error": "Pseudo déjà pris ou erreur de connexion."}
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.post("/login")
def login(user: UserLogin):
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cursor.execute("SELECT id, password_hash FROM users WHERE username = %s", (user.username,))
        db_user = cursor.fetchone()
        
        if not db_user or not pwd_context.verify(user.password, db_user[1]):
            raise HTTPException(status_code=400, detail="Identifiants incorrects")
        
        token_data = {"user_id": db_user[0], "exp": datetime.utcnow() + timedelta(hours=2)}
        token = jwt.encode(token_data, SECRET_KEY, algorithm=ALGORITHM)
        
        return {"access_token": token, "username": user.username}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Erreur DB Login: {e}")
        raise HTTPException(status_code=500, detail="Erreur interne du serveur")
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.post("/favorites")
async def add_favorite(request: Request, background_tasks: BackgroundTasks):
    user_id = get_current_user_id(request)
    movie = await request.json()
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM favorites WHERE user_id = %s AND tmdb_id = %s", (user_id, movie.get("tmdb_id")))
        if cursor.fetchone():
            return {"error": "Ce film est déjà dans vos favoris !"}
        
        cursor.execute("INSERT INTO favorites (tmdb_id, title, year, description, image_url, user_id) VALUES (%s, %s, %s, %s, %s, %s)", 
                       (movie.get("tmdb_id"), movie.get("title"), movie.get("year"), movie.get("description"), movie.get("image_url"), user_id))
        
        background_tasks.add_task(log_to_kafka, "add_favorite", {"user_id": user_id, "movie_title": movie.get("title")})
        return {"message": "Ajouté aux favoris ❤️"}
    except Exception as e:
        print(f"Erreur DB Ajout favori: {e}")
        return {"error": str(e)}
    finally:
        if cursor: cursor.close()
        if conn: conn.close()

@app.get("/favorites")
def get_favorites(request: Request):
    user_id = get_current_user_id(request)
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT tmdb_id, title, year, description, image_url FROM favorites WHERE user_id = %s", (user_id,))
        rows = cursor.fetchall()
        return [{"tmdb_id": r[0], "title": r[1], "year": r[2], "description": r[3], "image_url": r[4]} for r in rows]
    except Exception as e:
        print(f"Erreur DB Lecture favoris: {e}")
        raise HTTPException(status_code=500, detail="Erreur serveur")
    finally:
        if cursor: cursor.close()
        if conn: conn.close()
    
@app.delete("/favorites/{tmdb_id}")
def remove_favorite(tmdb_id: int, request: Request):
    user_id = get_current_user_id(request)
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM favorites WHERE tmdb_id = %s AND user_id = %s", (tmdb_id, user_id))
        return {"message": "Favori supprimé avec succès"}
    except Exception as e:
        print(f"Erreur DB Supression favori: {e}")
        return {"error": str(e)}
    finally:
        if cursor: cursor.close()
        if conn: conn.close()
