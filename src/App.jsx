import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import urbanLegends from "./data/urbanLegends.json";
import { books, movies, podcasts, stories, trueStoryMovies, universes } from "./data/catalog.js";

const AccountContext = createContext(null);

function mediaUrl(file) {
  return `/media/${encodeURIComponent(file).replace(/%3D/gi, "=")}`;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "The request could not be completed.");
  return body;
}

function App() {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [favoriteCounts, setFavoriteCounts] = useState({});
  const [communityFavoriteTotal, setCommunityFavoriteTotal] = useState(0);
  const [favoriteCountsLoaded, setFavoriteCountsLoaded] = useState(false);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountLoadError, setAccountLoadError] = useState("");
  const [favoriteLoadError, setFavoriteLoadError] = useState("");
  const allSeries = [...stories, ...podcasts];
  const storyRoute = location.pathname.startsWith("/podcasts/") ? "/podcasts/" : "/stories/";
  const currentSeries = allSeries.find((story) => location.pathname === `${storyRoute}${story.id}`);
  const titles = {
    "/": "Home",
    "/movies": "Horror Movies",
    "/movies/true-stories": "Movies Based on True Story",
    "/universes": "Horror Movie Universe",
    "/stories": "Horror Stories",
    "/podcasts": "Horror Stories",
    "/books": "Horror Books",
    "/urban-legends": "Indian Urban Legends",
    "/me": "My Account",
    "/register": "Create Account",
    "/login": "Sign In",
    "/suggestions/sent": "Thanks for Your Suggestions"
  };

  useEffect(() => {
    document.title = `Bhram Paradox — ${currentSeries?.title || titles[location.pathname] || "Horror Stories"}`;
  }, [currentSeries, location.pathname]);

  useEffect(() => {
    let active = true;

    async function loadAccount() {
      try {
        const response = await fetch("/api/auth/me");
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || "Unable to load your account.");
        if (active) setUser(body.user);
        if (body.user) {
          const result = await apiRequest("/api/favorites");
          if (active) setFavorites(result.favorites);
        }
      } catch (error) {
        if (active) setAccountLoadError(error.message);
      } finally {
        if (active) setAccountLoading(false);
      }
    }

    async function loadFavoriteCounts() {
      try {
        const result = await apiRequest("/api/favorites/counts");
        if (!active) return;
        setFavoriteCounts(Object.fromEntries(
          result.counts.map(({ content_type, content_id, count }) => [`${content_type}:${content_id}`, count])
        ));
        setCommunityFavoriteTotal(result.total);
        setFavoriteCountsLoaded(true);
      } catch (error) {
        if (active) setFavoriteLoadError(error.message);
      }
    }

    loadAccount();
    loadFavoriteCounts();
    return () => { active = false; };
  }, []);

  async function refreshUserFavorites() {
    const result = await apiRequest("/api/favorites");
    setFavorites(result.favorites);
  }

  async function refreshFavoriteCounts() {
    const result = await apiRequest("/api/favorites/counts");
    setFavoriteCounts(Object.fromEntries(
      result.counts.map(({ content_type, content_id, count }) => [`${content_type}:${content_id}`, count])
    ));
    setCommunityFavoriteTotal(result.total);
    setFavoriteCountsLoaded(true);
    setFavoriteLoadError("");
  }

  const accountState = {
    user,
    setUser,
    favorites,
    setFavorites,
    favoriteCounts,
    favoriteCountsLoaded,
    communityFavoriteTotal,
    accountLoading,
    accountLoadError,
    favoriteLoadError,
    setAccountLoadError,
    refreshUserFavorites,
    refreshFavoriteCounts
  };

  return (
    <AccountContext.Provider value={accountState}>
      <div className="app-shell">
        <SiteHeader isHome={location.pathname === "/"} user={user} />
        <main>
          {favoriteLoadError && (
            <p className="favorite-load-error" role="alert">
              Community favorite totals are unavailable: {favoriteLoadError}
            </p>
          )}
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/movies" element={<MoviesPage />} />
            <Route path="/movies/true-stories" element={<TrueStoriesPage />} />
            <Route path="/universes" element={<UniversesPage />} />
            <Route path="/stories" element={<StoriesPage />} />
            <Route path="/stories/:storyId" element={<StoryPage />} />
            <Route path="/podcasts" element={<PodcastsPage />} />
            <Route path="/podcasts/:storyId" element={<StoryPage />} />
            <Route path="/books" element={<BooksPage />} />
            <Route path="/urban-legends" element={<UrbanLegendsPage />} />
            <Route path="/me" element={<MePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/suggestions/sent" element={<ThanksPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
    </AccountContext.Provider>
  );
}

function SiteHeader({ isHome, user }) {
  return (
    <header>
      {isHome && <CanvasScene />}
      <nav className="site-nav" aria-label="Main navigation">
        <NavLink to="/" end>HOME</NavLink>
        <div className="dropdown">
          <button className="dropbutton" type="button" aria-haspopup="true">MOVIES ▾</button>
          <div className="dropdowncontent">
            <NavLink to="/movies">MOVIES</NavLink>
            <NavLink to="/universes">UNIVERSE</NavLink>
            <NavLink to="/movies/true-stories">BASED ON TRUE STORY</NavLink>
          </div>
        </div>
        <NavLink to="/podcasts">PODCASTS</NavLink>
        <NavLink to="/stories">STORIES</NavLink>
        <NavLink to="/books">BOOKS</NavLink>
        <NavLink to="/urban-legends">URBAN LEGENDS</NavLink>
        <NavLink to="/me" aria-label={user ? `My account, ${user.username}` : "My account"}>ME</NavLink>
      </nav>
    </header>
  );
}

function CanvasScene() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const context = canvas.getContext("2d");
    if (!context) return undefined;
    const ghost = { x: 50, y: 75, radius: 20, speed: 1.5, direction: 1, floatOffset: 0 };
    let frameId;
    let active = true;
    let width = 0;
    const height = 150;

    function resize() {
      if (!active || !canvas.isConnected) return;
      const nextWidth = canvas.parentElement?.clientWidth || 0;
      if (!nextWidth) return;
      if (nextWidth === width) return;
      width = nextWidth;
      canvas.width = width;
      canvas.height = height;
      ghost.x = Math.min(ghost.x, width - ghost.radius);
    }

    function drawTree(x, bottom, treeHeight) {
      const trunkWidth = treeHeight * 0.1;
      const branchLength = treeHeight * 0.3;
      context.fillRect(x - trunkWidth / 2, bottom - treeHeight, trunkWidth, treeHeight);
      context.beginPath();
      context.moveTo(x, bottom - treeHeight);
      context.lineTo(x - trunkWidth * 2, bottom - treeHeight + branchLength);
      context.lineTo(x + trunkWidth * 2, bottom - treeHeight + branchLength * 1.5);
      context.lineTo(x, bottom - treeHeight + branchLength * 2);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(x, bottom - treeHeight * 0.5);
      context.lineTo(x - trunkWidth * 1.5, bottom - treeHeight * 0.5 + branchLength * 0.5);
      context.lineTo(x + trunkWidth * 1.5, bottom - treeHeight * 0.5 + branchLength * 0.8);
      context.closePath();
      context.fill();
    }

    function drawGhost() {
      const { x, y, radius } = ghost;
      const pulse = 0.5 + Math.sin(ghost.floatOffset * 2.4) * 0.5;
      context.save();
      context.fillStyle = "#f5f1f1";
      context.beginPath();
      context.arc(x, y, radius, Math.PI, 0);
      context.lineTo(x + radius, y + radius * 1.5);
      context.lineTo(x + radius * 0.7, y + radius * 1.3);
      context.lineTo(x + radius * 0.3, y + radius * 1.5);
      context.lineTo(x, y + radius * 1.3);
      context.lineTo(x - radius * 0.3, y + radius * 1.5);
      context.lineTo(x - radius * 0.7, y + radius * 1.3);
      context.lineTo(x - radius, y + radius * 1.5);
      context.closePath();
      context.shadowColor = `rgba(255, 0, 20, ${0.45 + pulse * 0.4})`;
      context.shadowBlur = 10 + pulse * 15;
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = `rgba(255, 45, 55, ${0.55 + pulse * 0.4})`;
      context.shadowBlur = 14 + pulse * 16;
      context.stroke();
      context.restore();

      context.save();
      context.fillStyle = "#090000";
      context.beginPath();
      context.arc(x - radius * 0.4, y - radius * 0.2, radius * 0.21, 0, Math.PI * 2);
      context.arc(x + radius * 0.4, y - radius * 0.2, radius * 0.21, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ff1018";
      context.shadowColor = "#ff001e";
      context.shadowBlur = 8 + pulse * 12;
      context.beginPath();
      context.arc(x - radius * 0.4, y - radius * 0.2, radius * 0.145, 0, Math.PI * 2);
      context.arc(x + radius * 0.4, y - radius * 0.2, radius * 0.145, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff2d5";
      context.shadowColor = "#ff2834";
      context.shadowBlur = 5 + pulse * 7;
      context.beginPath();
      context.arc(x - radius * 0.4, y - radius * 0.2, radius * 0.055, 0, Math.PI * 2);
      context.arc(x + radius * 0.4, y - radius * 0.2, radius * 0.055, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    function draw() {
      if (!active || !canvas.isConnected) return;
      resize();
      if (!width) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#000";
      context.beginPath();
      context.moveTo(0, height);
      context.lineTo(width * 0.15, height * 0.5);
      context.lineTo(width * 0.25, height * 0.8);
      context.lineTo(width * 0.35, height * 0.4);
      context.lineTo(width * 0.45, height);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(width * 0.3, height);
      context.lineTo(width * 0.5, height * 0.3);
      context.lineTo(width * 0.65, height * 0.7);
      context.lineTo(width * 0.8, height);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(width * 0.6, height);
      context.lineTo(width * 0.75, height * 0.6);
      context.lineTo(width * 0.9, height);
      context.closePath();
      context.fill();
      drawTree(width * 0.05, height, height * 0.4);
      drawTree(width * 0.28, height, height * 0.6);
      drawTree(width * 0.55, height, height * 0.5);
      drawTree(width * 0.8, height, height * 0.45);
      drawTree(width * 0.95, height, height * 0.3);
      ghost.x += ghost.speed * ghost.direction;
      if (ghost.x + ghost.radius > width || ghost.x - ghost.radius < 0) ghost.direction *= -1;
      ghost.floatOffset += 0.05;
      ghost.y = height / 2 + Math.sin(ghost.floatOffset) * 5;
      drawGhost();
      frameId = requestAnimationFrame(draw);
    }

    window.addEventListener("resize", resize);
    draw();
    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas className="site-canvas" ref={canvasRef} aria-hidden="true" />;
}

function HomePage() {
  return (
    <>
      <h1 className="home-title">Welcome to Bhram Paradox</h1>
      <p className="defination">Where nightmare begins and sanity ends...</p>
      <p className="defination">SPREADING LIGHT IS A QUALITY OF GOD , AND I'M NOT GOD .</p>
      <HomeCollectionSection
        id="home-movies"
        title="Horror Movies"
        description="Unlock the vault of horror that never sleeps."
        to="/movies"
      >
        <div className="home-preview-grid">
          {movies.slice(0, 3).map((movie) => (
            <article className="home-preview-card" key={movie.id}>
              <img src={mediaUrl(movie.image)} alt={`${movie.title} poster`} loading="lazy" />
              <div className="home-preview-copy">
                <h3><Link to="/movies">{movie.title}</Link></h3>
                <p className="home-preview-meta">Director: {movie.director}</p>
                <p>{movie.description.replace(/\n/g, " ")}</p>
                <FavoriteButton contentType="movie" contentId={movie.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-true-stories"
        title="Movies Based on True Story"
        description="The scariest stories are the ones that actually happened."
        to="/movies/true-stories"
      >
        <div className="home-preview-grid">
          {trueStoryMovies.slice(0, 3).map((movie) => (
            <article className="home-preview-card" key={movie.id}>
              <img src={mediaUrl(movie.image)} alt={`${movie.title} poster`} loading="lazy" />
              <div className="home-preview-copy">
                <h3><Link to="/movies/true-stories">{movie.title}</Link></h3>
                <p className="home-preview-meta">{movie.year} · Director: {movie.director}</p>
                <p><strong>Real story:</strong> {movie.realStory.replace(/\n/g, " ")}</p>
                <FavoriteButton contentType="true-story" contentId={movie.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-universes"
        title="Horror Movie Universes"
        description="Enter the twisted realms where horror franchises collide."
        to="/universes"
      >
        <div className="home-preview-grid">
          {universes.slice(0, 3).map((universe) => (
            <article className="home-preview-card" key={universe.id}>
              <img src={mediaUrl(universe.image)} alt={universe.title} loading="lazy" />
              <div className="home-preview-copy">
                <h3><Link to="/universes">{universe.title}</Link></h3>
                <p className="home-preview-meta">Owner: {universe.owner} · {universe.country}</p>
                <p>{universe.description.replace(/\n/g, " ")}</p>
                <FavoriteButton contentType="universe" contentId={universe.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-stories"
        title="Horror Stories"
        description="From the heart of darkness, stories to haunt your dreams."
        to="/stories"
      >
        <div className="home-preview-grid">
          {stories.slice(0, 3).map((story) => (
            <article className="home-preview-card" key={story.id}>
              <Link to={`/stories/${story.id}`}>
                <img src={mediaUrl(story.image)} alt={story.title} loading="lazy" />
              </Link>
              <div className="home-preview-copy">
                <h3><Link to={`/stories/${story.id}`}>{story.title}</Link></h3>
                <p className="home-preview-meta">{story.tags}</p>
                <p>{story.description}</p>
                <FavoriteButton contentType="story" contentId={story.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-podcasts"
        title="Podcasts"
        description="Listen closely. Something is waiting in the static."
        to="/podcasts"
      >
        <div className="home-preview-grid">
          {podcasts.slice(0, 3).map((podcast) => (
            <article className="home-preview-card" key={podcast.id}>
              <Link to={`/podcasts/${podcast.id}`}>
                <img src={mediaUrl(podcast.image)} alt={podcast.title} loading="lazy" />
              </Link>
              <div className="home-preview-copy">
                <h3><Link to={`/podcasts/${podcast.id}`}>{podcast.title}</Link></h3>
                <p className="home-preview-meta">{podcast.tags}</p>
                <p>{podcast.description}</p>
                <FavoriteButton contentType="podcast" contentId={podcast.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-books"
        title="Horror Books"
        description="Ink and fear bleed together in every chapter."
        to="/books"
      >
        <div className="home-preview-grid">
          {books.slice(0, 3).map((book) => (
            <article className="home-preview-card home-book-card" key={book.id}>
              <img src={mediaUrl(book.image)} alt={`${book.title} cover`} loading="lazy" />
              <div className="home-preview-copy">
                <h3><Link to="/books">{book.title}</Link></h3>
                <p className="home-preview-meta">Author: {book.author}</p>
                <p>{book.description}</p>
                <FavoriteButton contentType="book" contentId={book.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <HomeCollectionSection
        id="home-legends"
        title="Indian Urban Legends"
        description="Someone older than you think is waiting in the darkness."
        to="/urban-legends"
      >
        <div className="home-preview-grid">
          {urbanLegends.slice(0, 3).map((legend, index) => (
            <article className="home-preview-card home-legend-card" key={legend.id}>
              <p className="home-legend-number">LEGEND / {String(index + 1).padStart(2, "0")}</p>
              <div className="home-preview-copy">
                <h3><Link to="/urban-legends">{legend.title}</Link></h3>
                <p className="home-preview-meta">{legend.region}</p>
                <p>{legend.description}</p>
                <FavoriteButton contentType="urban-legend" contentId={legend.id} />
              </div>
            </article>
          ))}
        </div>
      </HomeCollectionSection>

      <section className="home-suggestion">
        <div className="suggest">
          <h2>Suggest Us</h2>
          <SuggestionForm />
        </div>
      </section>
    </>
  );
}

function HomeCollectionSection({ id, title, description, to, children }) {
  return (
    <section className="home-collection" id={id} aria-labelledby={`${id}-title`}>
      <div className="home-collection-heading">
        <div>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
        <Link to={to}>View all <span aria-hidden="true">↗</span></Link>
      </div>
      {children}
    </section>
  );
}

function FavoriteButton({ contentType, contentId }) {
  const account = useContext(AccountContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const key = `${contentType}:${contentId}`;
  const isFavorite = account.favorites.some(
    (favorite) => favorite.content_type === contentType && favorite.content_id === contentId
  );
  const count = account.favoriteCounts[key] ?? (account.favoriteCountsLoaded ? 0 : "…");

  async function toggleFavorite() {
    if (!account.user) {
      navigate("/register", {
        state: {
          returnTo: location.pathname,
          notice: "Create an account or sign in to save favorites. You can browse without registering."
        }
      });
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      if (isFavorite) {
        await apiRequest(
          `/api/favorites/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}`,
          { method: "DELETE" }
        );
      } else {
        await apiRequest("/api/favorites", {
          method: "POST",
          body: JSON.stringify({ contentType, contentId })
        });
      }
      await Promise.all([account.refreshUserFavorites(), account.refreshFavoriteCounts()]);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="favorite-action">
      <button
        className={`favorite-button${isFavorite ? " is-favorite" : ""}`}
        type="button"
        onClick={toggleFavorite}
        disabled={busy || account.accountLoading}
        aria-pressed={isFavorite}
        aria-label={`${isFavorite ? "Remove from" : "Add to"} favorites; ${count} total saves`}
      >
        <span aria-hidden="true">{isFavorite ? "♥" : "♡"}</span>
        {isFavorite ? "Saved" : "Favorite"}
        <span className="favorite-count">{count}</span>
      </button>
      {status && <p className="form-error" role="alert">{status}</p>}
    </div>
  );
}

function getFavoriteDetails(favorite) {
  const sources = {
    movie: { items: movies, label: "Movie" },
    "true-story": { items: trueStoryMovies, label: "True-story movie" },
    universe: { items: universes, label: "Movie universe" },
    book: { items: books, label: "Book" },
    story: { items: stories, label: "Story" },
    podcast: { items: podcasts, label: "Podcast" },
    "urban-legend": { items: urbanLegends, label: "Urban legend" }
  };
  const source = sources[favorite.content_type];
  const item = source?.items.find(({ id }) => id === favorite.content_id);
  return {
    title: item?.title || favorite.content_id,
    image: item?.image,
    label: source?.label || favorite.content_type
  };
}

function MePage() {
  const account = useContext(AccountContext);
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = useState("");

  async function signOut() {
    setLogoutError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      account.setUser(null);
      account.setFavorites([]);
      navigate("/");
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  if (account.accountLoading) {
    return <p className="account-message">Checking your account…</p>;
  }

  if (!account.user) {
    return (
      <section className="account-page">
        <h1 className="account-title">ME</h1>
        <div className="account-panel account-gate">
          <h2>The archive remembers.</h2>
          <p>Create an account to keep your details and saved favorites. You can explore the site without signing up.</p>
          {account.accountLoadError && <p className="form-error" role="alert">{account.accountLoadError}</p>}
          <div className="account-actions">
            <Link className="account-submit" to="/register">Create account</Link>
            <Link className="account-secondary" to="/login">Sign in</Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="account-page">
      <h1 className="account-title">ME</h1>
      <div className="account-layout">
        <section className="account-panel" aria-labelledby="account-details-title">
          <h2 id="account-details-title">Account details</h2>
          <dl className="account-details">
            <div><dt>Name</dt><dd>{account.user.fullName}</dd></div>
            <div><dt>Email</dt><dd>{account.user.email}</dd></div>
            <div><dt>Username</dt><dd>@{account.user.username}</dd></div>
          </dl>
          <button className="account-secondary" type="button" onClick={signOut}>Sign out</button>
          {logoutError && <p className="form-error" role="alert">{logoutError}</p>}
          {account.accountLoadError && <p className="form-error" role="alert">{account.accountLoadError}</p>}
        </section>

        <section className="account-panel account-favorites" aria-labelledby="account-favorites-title">
          <div className="account-favorites-heading">
            <div>
              <h2 id="account-favorites-title">All favorites</h2>
              <p>{account.favorites.length} saved by you</p>
            </div>
            <p className="community-favorite-total">
              {account.favoriteCountsLoaded ? account.communityFavoriteTotal : "…"} saved by everyone
            </p>
          </div>
          {account.favoriteLoadError && <p className="form-error" role="alert">{account.favoriteLoadError}</p>}
          {account.favorites.length === 0 ? (
            <p className="account-empty">Your collection is empty. Save something that follows you home.</p>
          ) : (
            <div className="account-favorites-grid">
              {account.favorites.map((favorite) => {
                const item = getFavoriteDetails(favorite);
                return (
                  <article className="account-favorite-card" key={`${favorite.content_type}:${favorite.content_id}`}>
                    {item.image && <img src={mediaUrl(item.image)} alt="" loading="lazy" />}
                    <div>
                      <p className="home-preview-meta">{item.label}</p>
                      <h3>{item.title}</h3>
                      <FavoriteButton contentType={favorite.content_type} contentId={favorite.content_id} />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <ChangePasswordForm />
      </div>
    </section>
  );
}

function RegisterPage() {
  const account = useContext(AccountContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function suggestUsername() {
    const first = ["Dread", "Grave", "Crypt", "Phantom", "Haunted", "Wicked", "Hollow", "Night"];
    const second = ["Whisper", "Raven", "Wraith", "Lantern", "Specter", "Moth", "Shade", "Omen"];
    setUsername(
      `${first[Math.floor(Math.random() * first.length)]}${second[Math.floor(Math.random() * second.length)]}${Math.floor(10 + Math.random() * 90)}`
    );
  }

  async function submit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("fullName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const normalizedUsername = username.trim();

    if (fullName.replace(/\s/g, "").length < 2) {
      setError("Name must contain at least two letters or characters.");
      return;
    }
    if (!/^[A-Za-z0-9_]{3,24}$/.test(normalizedUsername)) {
      setError("Username must contain 3–24 letters, numbers, or underscores.");
      return;
    }
    if (password.length < 10) {
      setError("Password must contain at least 10 characters.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          email,
          username: normalizedUsername,
          password
        })
      });
      account.setUser(result.user);
      account.setFavorites([]);
      account.setAccountLoadError("");
      account.refreshFavoriteCounts().catch((refreshError) => account.setAccountLoadError(refreshError.message));
      navigate(location.state?.returnTo || "/me", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Join the Archive" description="Create your account to keep the things that haunt you.">
      {location.state?.notice && <p className="account-note">{location.state.notice}</p>}
      {account.accountLoadError && <p className="form-error" role="alert">{account.accountLoadError}</p>}
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">
          <span>Name</span>
          <input type="text" name="fullName" autoComplete="name" required minLength="2" maxLength="100" />
        </label>
        <label className="account-field">
          <span>Email</span>
          <input type="email" name="email" autoComplete="email" required maxLength="254" />
        </label>
        <div className="account-field">
          <label htmlFor="register-username">Username</label>
          <div className="username-input-row">
            <input
              id="register-username"
              type="text"
              name="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              pattern="[A-Za-z0-9_]{3,24}"
              title="Use 3–24 letters, numbers, or underscores."
              required
              maxLength="24"
            />
            <button className="username-suggest" type="button" onClick={suggestUsername}>Suggest username</button>
          </div>
        </div>
        <PasswordField id="register-password" name="password" label="Password" autoComplete="new-password" minLength={10} />
        <p className="account-hint">Use at least 10 characters.</p>
        <button className="account-submit" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
      <p className="account-switch">Already have an account? <Link to="/login" state={location.state}>Sign in</Link></p>
    </AuthPage>
  );
}

function LoginPage() {
  const account = useContext(AccountContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password")
        })
      });
      account.setUser(result.user);
      account.setAccountLoadError("");
      navigate(location.state?.returnTo || "/me", { replace: true });
      Promise.all([account.refreshUserFavorites(), account.refreshFavoriteCounts()])
        .catch((refreshError) => account.setAccountLoadError(refreshError.message));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Return to the Archive" description="Sign in to revisit the things you saved.">
      {location.state?.notice && <p className="account-note">{location.state.notice}</p>}
      <form className="account-form" onSubmit={submit}>
        <label className="account-field">
          <span>Email or username</span>
          <input type="text" name="email" autoComplete="username" required minLength="3" maxLength="254" />
        </label>
        <PasswordField id="login-password" name="password" label="Password" autoComplete="current-password" minLength={1} />
        <button className="account-submit" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
      <p className="account-switch">New here? <Link to="/register" state={location.state}>Create an account</Link></p>
    </AuthPage>
  );
}

function ChangePasswordForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (formData.get("newPassword") !== formData.get("confirmPassword")) {
      setError("The new passwords do not match.");
      setMessage("");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: formData.get("currentPassword"),
          newPassword: formData.get("newPassword")
        })
      });
      form.reset();
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-panel" aria-labelledby="change-password-title">
      <h2 id="change-password-title">Change password</h2>
      <form className="account-form" onSubmit={submit}>
        <PasswordField id="current-password" name="currentPassword" label="Current password" autoComplete="current-password" minLength={1} />
        <PasswordField id="new-password" name="newPassword" label="New password" autoComplete="new-password" minLength={10} />
        <PasswordField id="confirm-password" name="confirmPassword" label="Confirm new password" autoComplete="new-password" minLength={10} />
        <button className="account-submit" type="submit" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
        {message && <p className="account-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </section>
  );
}

function PasswordField({ id, name, label, autoComplete, minLength }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-input-row">
        <input
          id={id}
          type={visible ? "text" : "password"}
          name={name}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          maxLength="128"
        />
        <button
          className="password-toggle"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {!visible && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

function AuthPage({ title, description, children }) {
  return (
    <section className="account-page">
      <h1 className="account-title">{title}</h1>
      <div className="account-panel auth-panel">
        <p className="auth-description">{description}</p>
        {children}
      </div>
    </section>
  );
}

function PageIntro({ title, description }) {
  return (
    <>
      <h1>{title}</h1>
      <p className="defination">{description}</p>
    </>
  );
}

function MovieCard({ movie }) {
  return (
    <article className="movie">
      <img src={mediaUrl(movie.image)} alt={`${movie.title} poster`} />
      <h2>{movie.title}</h2>
      <p><strong>Director:</strong> {movie.director}</p>
      <p><strong>Lead Actors:</strong> {movie.cast}</p>
      <TextLines text={movie.description} />
      <FavoriteButton contentType="movie" contentId={movie.id} />
      <div className="clear" />
    </article>
  );
}

function MoviesPage() {
  return (
    <>
      <PageIntro title="Horror Movies" description="Unlock the vault of horror that never sleeps..." />
      {movies.map((movie) => <MovieCard key={movie.id} movie={movie} />)}
    </>
  );
}

function TrueStoriesPage() {
  return (
    <>
      <PageIntro title="MOVIES BASED ON TRUE STORY" description="The scariest stories are the ones that actually happened." />
      {trueStoryMovies.map((movie) => (
        <article className="movie" key={movie.id}>
          <h2>{movie.title}</h2>
          <img src={mediaUrl(movie.image)} alt={`${movie.title} poster`} />
          <p><strong>Director:</strong> {movie.director}</p>
          <p><strong>Lead Actors:</strong> {movie.cast}</p>
          <p><strong>Movie Story:</strong><br /><br /><TextLines text={movie.movieStory} /></p>
          <p><strong>Real Story:</strong><br /><br /><TextLines text={movie.realStory} /></p>
          <FavoriteButton contentType="true-story" contentId={movie.id} />
          <div className="clear" />
        </article>
      ))}
    </>
  );
}

function BooksPage() {
  return (
    <section className="books-section">
      <PageIntro title="Horror Books" description="Ink and fear bleeds together in each chapter..." />
      {books.map((book, index) => (
        <article className="book" key={book.id}>
          <img src={mediaUrl(book.image)} alt={`${book.title} cover`} loading="lazy" />
          <div className="book-info">
            <div className="book-title">{index + 1}. {book.title}</div>
            <br />
            <div className="book-author">Author : {book.author}</div>
            <div className="book-desc">{book.description}</div>
            <FavoriteButton contentType="book" contentId={book.id} />
          </div>
        </article>
      ))}
    </section>
  );
}

function StoriesPage() {
  return <SeriesList title="Horror Stories" description="From the heart of Darkness some stories will devour your sleep and haunt your dreams..." items={stories} basePath="/stories" />;
}

function PodcastsPage() {
  return <SeriesList title="Horror Stories" description="From the heart of Darkness some stories will devour your sleep and haunt your dreams..." items={podcasts} basePath="/podcasts" />;
}

function SeriesList({ title, description, items, basePath }) {
  const contentType = basePath === "/podcasts" ? "podcast" : "story";
  return (
    <>
      <PageIntro title={title} description={description} />
      {items.map((story) => (
        <article className="story" key={story.id}>
          <Link to={`${basePath}/${story.id}`}><img src={mediaUrl(story.image)} alt={story.title} loading="lazy" /></Link>
          <h2><Link to={`${basePath}/${story.id}`}>{story.title}</Link></h2>
          <p>{story.tags}</p>
          {story.cast && <p><strong>Cast:</strong> {story.cast}</p>}
          <p>{story.description}</p>
          <FavoriteButton contentType={contentType} contentId={story.id} />
          <div className="clear" />
        </article>
      ))}
    </>
  );
}

function UniversesPage() {
  return (
    <section className="uni">
      <PageIntro title="HORROR MOVIE UNIVERSE" description="Enter the twisted realms where horror franchises collide and legends are born." />
      {universes.map((universe) => (
        <article className="universe" key={universe.id}>
          <h1>{universe.title}</h1>
          <img src={mediaUrl(universe.image)} alt={universe.title} loading="lazy" />
          <FavoriteButton contentType="universe" contentId={universe.id} />
          <p><span className="label">Owner:</span> {universe.owner}</p>
          <p><span className="label">Country:</span> {universe.country}</p>
          <br />
          <h3 className="atu">About This Universe:</h3>
          <br />
          <p>{universe.description}</p>
          <br />
          {universe.films.map((film) => (
            <article className="movies" key={`${universe.id}-${film.title}`}>
              <img src={mediaUrl(film.image)} alt={film.title} loading="lazy" />
              <br />
              <div className="movies-details">
                <h3>{film.title}</h3>
                <p><span className="label">Director:</span> {film.director}</p>
                <p><span className="label">Lead Actors:</span> {film.cast}</p>
                <br />
                <p>{film.description}</p>
                <br />
              </div>
            </article>
          ))}
        </article>
      ))}
    </section>
  );
}

function StoryPage() {
  const { storyId } = useParams();
  const location = useLocation();
  const isPodcast = location.pathname.startsWith("/podcasts/");
  const series = isPodcast ? podcasts : stories;
  const story = series.find((item) => item.id === storyId);
  if (!story) return <NotFoundPage />;
  return (
    <>
      <PageIntro title="Horror Stories" description="From the heart of Darkness some stories will devour your sleep and haunt your dreams..." />
      <FavoriteButton contentType={isPodcast ? "podcast" : "story"} contentId={story.id} />
      {story.episodes.length === 0 ? (
        <article className="story"><img src={mediaUrl(story.image)} alt={story.title} /><h2>{story.title}</h2><p>{story.description}</p></article>
      ) : story.episodes.map(([title, audio, description]) => (
        <article className="story" key={audio}>
          <img src={mediaUrl(story.image)} alt={story.title} loading="lazy" />
          <h2>{title}</h2>
          <br />
          <audio controls preload="none" src={mediaUrl(audio)} aria-label={`Play ${title}`} />
          <br />
          <TextLines text={description} />
          <div className="clear" />
        </article>
      ))}
    </>
  );
}

function UrbanLegendsPage() {
  return (
    <section className="urban">
      <PageIntro title="INDIAN URBAN LEGENDS" description="Someone is older then you think , waiting in darkness for you." />
      {urbanLegends.map((legend, index) => (
        <article className="legend" key={legend.id}>
          <h2>{index + 1}. {legend.title}</h2>
          <p className="region">({legend.region})</p>
          <p>{legend.description}</p>
          <FavoriteButton contentType="urban-legend" contentId={legend.id} />
        </article>
      ))}
    </section>
  );
}

function SuggestionForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setStatus("");
    try {
      await apiRequest("/api/suggestions", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          message: formData.get("suggestions")
        })
      });
      window.location.assign("/suggestions/sent");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <input type="text" name="name" placeholder="Name" aria-label="Name" required minLength="2" maxLength="100" />
      <input type="email" name="email" placeholder="Email" aria-label="Email" required maxLength="254" />
      <textarea name="suggestions" rows="3" placeholder="Suggestions" aria-label="Suggestions" required minLength="10" maxLength="2000" />
      <button type="submit" disabled={busy}>{busy ? "Sending..." : "Submit"}</button>
      {status && <p className="form-error" role="alert">{status}</p>}
    </form>
  );
}

function ThanksPage() {
  return (
    <>
      <h1 className="thanks">THANKS FOR YOUR SUGGESTIONS WE'LL REVIEW IT AND CONTACT YOU SOON</h1>
      <p className="thanks-back"><Link to="/">BHRAM PARADOX</Link></p>
    </>
  );
}

function NotFoundPage() {
  return (
    <>
      <h1>Horror Stories</h1>
      <p className="defination">This story could not be found...</p>
      <p className="thanks-back"><Link to="/">HOME</Link></p>
    </>
  );
}

function TextLines({ text }) {
  const lines = text.split("\n");
  return lines.map((line, index) => (
    <span key={`${index}-${line}`}>{line}{index < lines.length - 1 && <br />}</span>
  ));
}

export default App;
