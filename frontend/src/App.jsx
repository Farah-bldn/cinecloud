import { useState, useEffect } from 'react'
import './App.css'

// URL de l'API : configurable via VITE_API_URL (Codespaces, docker compose...).
// Par défaut : l'IP Minikube utilisée par le déploiement Kubernetes.
const API_URL = import.meta.env.VITE_API_URL || "http://192.168.49.2:30002"

// --- DICTIONNAIRE DE TRADUCTION ---
const t = {
  fr: {
    allGenres: "Tous les genres",
    searchPlaceholder: "Rechercher un film...",
    searchBtn: "Rechercher",
    homeBtn: "🏠 Retour Accueil",
    favBtn: "❤️ Mes Favoris",
    login: "S'identifier",
    signup: "S'inscrire",
    logout: "Déconnexion",
    username: "Nom d'utilisateur",
    password: "Mot de passe",
    newSignup: "Nouveau ? S'inscrire",
    alreadyAccount: "Déjà un compte ? S'identifier",
    cancel: "Annuler",
    heroTitle: "Tous vos films. Sans limite.",
    heroSubtitle: "Connectez-vous pour découvrir, rechercher et sauvegarder votre collection.",
    heroBtn: "Commencer l'exploration",
    back: "← Retour",
    synopsis: "Synopsis",
    cast: "Casting Principal",
    addFav: "❤️ Ajouter aux favoris",
    similar: "Vous aimerez aussi...",
    addedFav: "+ Favoris",
    emptyFav: "Votre liste est vide.",
    emptySearch: "Aucun film trouvé...",
    loadMore: "Afficher plus de films 🍿",
    successLogin: "Connexion réussie !",
    successSignup: "Inscription réussie ! Connecte-toi maintenant.",
    successLogout: "Déconnecté avec succès.",
    addedToFav: "Ajouté aux favoris ❤️",
    removedFromFav: "Film retiré des favoris",
    errorAdd: "Erreur lors de l'ajout."
  },
  en: {
    allGenres: "All genres",
    searchPlaceholder: "Search for a movie...",
    searchBtn: "Search",
    homeBtn: "🏠 Back Home",
    favBtn: "❤️ My Favorites",
    login: "Sign In",
    signup: "Sign Up",
    logout: "Logout",
    username: "Username",
    password: "Password",
    newSignup: "New here? Sign Up",
    alreadyAccount: "Already have an account? Sign In",
    cancel: "Cancel",
    heroTitle: "All your movies. Unlimited.",
    heroSubtitle: "Sign in to discover, search, and save your personal collection.",
    heroBtn: "Start Exploring",
    back: "← Back",
    synopsis: "Synopsis",
    cast: "Top Cast",
    addFav: "❤️ Add to favorites",
    similar: "You might also like...",
    addedFav: "+ Favorite",
    emptyFav: "Your list is empty.",
    emptySearch: "No movies found...",
    loadMore: "Load more movies 🍿",
    successLogin: "Login successful!",
    successSignup: "Signup successful! You can now log in.",
    successLogout: "Logged out successfully.",
    addedToFav: "Added to favorites ❤️",
    removedFromFav: "Movie removed from favorites",
    errorAdd: "Error adding to favorites."
  }
}

function App() {
  // NOUVEAU : État pour la langue (sauvegardé dans le navigateur)
  const [lang, setLang] = useState(localStorage.getItem("lang") || "fr")

  const [movies, setMovies] = useState([])
  const [genres, setGenres] = useState([])
  const [query, setQuery] = useState("")
  const [selectedGenre, setSelectedGenre] = useState("")
  const [viewingFavorites, setViewingFavorites] = useState(false)
  
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [similarMovies, setSimilarMovies] = useState([])
  const [showScrollTop, setShowScrollTop] = useState(false)

  const [token, setToken] = useState(localStorage.getItem("token") || null)
  const [username, setUsername] = useState(localStorage.getItem("username") || "")
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [isLoginMode, setIsLoginMode] = useState(true)
  const [authData, setAuthData] = useState({ username: "", password: "" })
  
  const [notification, setNotification] = useState(null)

  const showNotification = (message) => {
    setNotification(message)
    setTimeout(() => setNotification(null), 3000)
  }

  // NOUVEAU : Fonction pour basculer la langue
  const toggleLanguage = () => {
    const newLang = lang === "fr" ? "en" : "fr"
    setLang(newLang)
    localStorage.setItem("lang", newLang)
  }

  useEffect(() => {
    if (token) {
      fetchMovies(1, selectedGenre)
      fetchGenres()
    }
  }, [token])

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 400) {
        setShowScrollTop(true)
      } else {
        setShowScrollTop(false)
      }
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const fetchGenres = async () => {
    try {
      const response = await fetch(`${API_URL}/genres`)
      const data = await response.json()
      setGenres(data)
    } catch (error) {
      console.error("Erreur genres", error)
    }
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    const endpoint = isLoginMode ? "/login" : "/register"
    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authData)
      })
      const data = await response.json()
      if (response.ok) {
        if (data.error) {
          showNotification("⚠️ " + data.error)
        } else if (isLoginMode) {
          setToken(data.access_token)
          setUsername(data.username)
          localStorage.setItem("token", data.access_token)
          localStorage.setItem("username", data.username)
          setShowAuthModal(false)
          showNotification(t[lang].successLogin)
        } else {
          showNotification(t[lang].successSignup)
          setIsLoginMode(true)
        }
      } else {
        showNotification(data.detail || data.error || "Erreur serveur.")
      }
    } catch (error) {
      showNotification("Erreur de connexion.")
    }
  }

  const handleLogout = () => {
    setToken(null)
    setUsername("")
    localStorage.removeItem("token")
    localStorage.removeItem("username")
    setViewingFavorites(false)
    setSelectedMovie(null)
    setMovies([])
    showNotification(t[lang].successLogout)
  }

  const handleGoHome = () => {
    if (token) {
      setViewingFavorites(false)
      setSelectedMovie(null)
      setQuery("")
      setSelectedGenre("")
      setCurrentPage(1)
      fetchMovies(1, "")
    }
  }

  const fetchMovies = async (page = 1, genreId = selectedGenre) => {
    try {
      let url = `${API_URL}/movies?limit=12&page=${page}`
      if (genreId) url += `&genre=${genreId}`
      
      const response = await fetch(url)
      const data = await response.json()
      
      if (page === 1) {
        setMovies(data)
      } else {
        setMovies(prevMovies => [...prevMovies, ...data])
      }
      
      setCurrentPage(page)
      setViewingFavorites(false)
      setSelectedMovie(null)
    } catch (error) {
      console.error("Erreur", error)
    }
  }

  const handleGenreChange = (e) => {
    const genreId = e.target.value
    setSelectedGenre(genreId)
    setQuery("")
    fetchMovies(1, genreId)
  }

  const fetchFavorites = async () => {
    try {
      const response = await fetch(`${API_URL}/favorites`, {
        headers: { "Authorization": `Bearer ${token}` }
      })
      const data = await response.json()
      setMovies(data)
      setViewingFavorites(true)
      setSelectedMovie(null)
    } catch (error) {
      console.error("Erreur", error)
    }
  }

  const addToFavorites = async (movie) => {
    try {
      const response = await fetch(`${API_URL}/favorites`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(movie)
      })
      const result = await response.json()
      
      if (result.error) {
        showNotification("⚠️ " + result.error) 
      } else {
        showNotification(t[lang].addedToFav) 
      }
    } catch (error) {
      showNotification(t[lang].errorAdd)
    }
  }

  const removeFromFavorites = async (tmdb_id) => {
    try {
      const response = await fetch(`${API_URL}/favorites/${tmdb_id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      })
      if (response.ok) {
        setMovies(movies.filter(m => m.tmdb_id !== tmdb_id))
        showNotification(t[lang].removedFromFav)
        if (selectedMovie && selectedMovie.tmdb_id === tmdb_id) {
          setSelectedMovie(null) 
        }
      }
    } catch (error) {
      console.error("Erreur", error)
    }
  }

  const handleSearch = async (e, page = 1) => {
    if (e) e.preventDefault()
    if (!query) return fetchMovies(1, selectedGenre)
    try {
      const response = await fetch(`${API_URL}/search?q=${query}&page=${page}`)
      const data = await response.json()
      
      if (page === 1) {
        setMovies(data)
      } else {
        setMovies(prevMovies => [...prevMovies, ...data])
      }
      
      setCurrentPage(page)
      setViewingFavorites(false)
      setSelectedGenre("")
      setSelectedMovie(null)
    } catch (error) {
      console.error("Erreur recherche", error)
    }
  }

  const loadMore = () => {
    const next = currentPage + 1
    if (query) {
      handleSearch(null, next)
    } else {
      fetchMovies(next, selectedGenre)
    }
  }

  const viewMovieDetails = async (movie_id) => {
    try {
      const resDetails = await fetch(`${API_URL}/movies/${movie_id}`)
      const dataDetails = await resDetails.json()
      setSelectedMovie(dataDetails)
      window.scrollTo({ top: 0, behavior: 'smooth' })

      const resSimilar = await fetch(`${API_URL}/movies/${movie_id}/similar`)
      const dataSimilar = await resSimilar.json()
      setSimilarMovies(dataSimilar)
    } catch (error) {
      console.error("Erreur détails", error)
    }
  }

  return (
    <div className="app-container">
      
      {notification && (
        <div className="notification-toast">
          {notification}
        </div>
      )}

      {showScrollTop && (
        <button className="btn-scroll-top" onClick={scrollToTop} title="Retour en haut">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="18 15 12 9 6 15"></polyline>
          </svg>
        </button>
      )}

      <header className="header">
        <div className="header-top">
          <div className="logo-container" onClick={handleGoHome} title="Ciné-Cloud Home">
            <img src="https://cineparthenay.fr/public/contenus/1e2017cebef6a5c05dfb68a978c4ad5f/images/logo-1-v3-pnge6cc9--w341.png" alt="Logo Ciné-Cloud" className="site-logo" />
            <h1 className="logo-text">Ciné-Cloud</h1>
          </div>
          <div className="auth-buttons">
            {/* BOUTON DE TRADUCTION MINIMALISTE */}
            <button onClick={toggleLanguage} className="lang-toggle-btn" title="Changer la langue / Change language">
              {lang === "fr" ? "EN" : "FR"}
            </button>
            
            {token ? (
              <>
                <span className="user-greeting">👤 {username}</span>
                <button onClick={handleLogout} className="btn-outline">{t[lang].logout}</button>
              </>
            ) : (
              <button onClick={() => setShowAuthModal(true)} className="btn-primary">{t[lang].login}</button>
            )}
          </div>
        </div>

        {token && !selectedMovie && (
          <form className="search-bar" onSubmit={handleSearch}>
            {!viewingFavorites && (
              <select className="input-field select-genre" value={selectedGenre} onChange={handleGenreChange}>
                <option value="">{t[lang].allGenres}</option>
                {genres.map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}
            <input
              className="input-field search-input"
              type="text"
              placeholder={t[lang].searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="btn-primary">{t[lang].searchBtn}</button>
            <button type="button" onClick={viewingFavorites ? handleGoHome : fetchFavorites} className="btn-secondary">
              {viewingFavorites ? t[lang].homeBtn : t[lang].favBtn}
            </button>
          </form>
        )}
      </header>

      {showAuthModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>{isLoginMode ? t[lang].login : t[lang].signup}</h2>
            <form onSubmit={handleAuthSubmit}>
              <input 
                className="input-field full-width"
                type="text" placeholder={t[lang].username} required
                value={authData.username}
                onChange={(e) => setAuthData({...authData, username: e.target.value})}
              />
              <input 
                className="input-field full-width"
                type="password" placeholder={t[lang].password} required
                value={authData.password}
                onChange={(e) => setAuthData({...authData, password: e.target.value})}
              />
              <button type="submit" className="btn-primary full-width modal-btn">
                {isLoginMode ? t[lang].login : t[lang].signup}
              </button>
            </form>
            <p className="auth-switch" onClick={() => setIsLoginMode(!isLoginMode)}>
              {isLoginMode ? t[lang].newSignup : t[lang].alreadyAccount}
            </p>
            <button onClick={() => setShowAuthModal(false)} className="btn-close">{t[lang].cancel}</button>
          </div>
        </div>
      )}

      {!token ? (
        <div className="landing-page" style={{ backgroundImage: `linear-gradient(rgba(11, 15, 25, 0.7), rgba(11, 15, 25, 0.95)), url('https://www.plex.tv/wp-content/uploads/2025/03/Watch-Free-Hero-2048x1152-1.png')` }}>
          <div className="landing-content">
            <h1>{t[lang].heroTitle}</h1>
            <p>{t[lang].heroSubtitle}</p>
            <button onClick={() => setShowAuthModal(true)} className="btn-primary btn-huge">{t[lang].heroBtn}</button>
          </div>
        </div>
      ) : selectedMovie ? (
        <div className="movie-detail-view">
          <div className="detail-hero" style={{ backgroundImage: `linear-gradient(to right, #0B0F19 20%, rgba(11, 15, 25, 0.6) 100%), url('${selectedMovie.backdrop_url}')` }}>
            <button className="btn-back" onClick={() => setSelectedMovie(null)}>{t[lang].back}</button>
            <div className="hero-content">
              <img src={selectedMovie.image_url} alt={selectedMovie.title} className="detail-poster" />
              <div className="detail-info">
                <h1>{selectedMovie.title} <span>({selectedMovie.year})</span></h1>
                <div className="detail-meta">
                  <span className="rating">⭐ {selectedMovie.rating}/10</span>
                  <span className="genres">{selectedMovie.genres?.join(", ")}</span>
                </div>
                <h3>{t[lang].synopsis}</h3>
                <p className="overview">{selectedMovie.description}</p>
                <h3>{t[lang].cast}</h3>
                <p className="cast">{selectedMovie.cast?.join(" • ")}</p>
                <div className="detail-actions">
                  <button onClick={() => addToFavorites(selectedMovie)} className="btn-primary">{t[lang].addFav}</button>
                </div>
              </div>
            </div>
          </div>
          
          {similarMovies.length > 0 && (
            <div className="similar-movies-section">
              <h2>{t[lang].similar}</h2>
              <div className="movie-grid mini-grid">
                {similarMovies.map(movie => (
                  <div key={movie.tmdb_id} className="movie-card" onClick={() => viewMovieDetails(movie.tmdb_id)}>
                    <div className="card-image-container">
                      <img src={movie.image_url || "https://via.placeholder.com/500x750?text=Pas+d'image"} alt={movie.title} />
                    </div>
                    <div className="movie-info">
                      <h2>{movie.title} <span className="movie-year">({movie.year})</span></h2>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <main className="main-content">
          <div className="movie-grid">
            {movies.length > 0 ? (
              movies.map((movie) => (
                <div key={movie.tmdb_id} className="movie-card">
                  <div className="card-image-container" onClick={() => viewMovieDetails(movie.tmdb_id)}>
                    {viewingFavorites && (
                      <button onClick={(e) => { e.stopPropagation(); removeFromFavorites(movie.tmdb_id); }} className="btn-remove-fav" title="Retirer">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                      </button>
                    )}
                    <img src={movie.image_url || "https://via.placeholder.com/500x750?text=Pas+d'image"} alt={movie.title} />
                  </div>
                  <div className="movie-info">
                    <h2 onClick={() => viewMovieDetails(movie.tmdb_id)}>{movie.title} <span className="movie-year">({movie.year})</span></h2>
                    {!viewingFavorites && (
                      <button onClick={() => addToFavorites(movie)} className="btn-add-fav">{t[lang].addedFav}</button>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <h2>{viewingFavorites ? t[lang].emptyFav : t[lang].emptySearch}</h2>
              </div>
            )}
          </div>

          {!viewingFavorites && movies.length > 0 && (
            <div className="load-more-container">
              <button onClick={loadMore} className="btn-load-more">
                {t[lang].loadMore}
              </button>
            </div>
          )}
        </main>
      )}
    </div>
  )
}

export default App
