import axios from "axios"
import Movie from "../models/Movie.js";
import Show from "../models/Show.js";

// IMDb IDs of the movies you want to offer
const IDS = [
  "tt1375666",   // Inception
  "tt0816692",   // Interstellar
  "tt15239678",  // Dune: Part Two
  "tt0468569",   // The Dark Knight
  "tt8178634",   // RRR
  "tt4154796",   // Avengers: Endgame
  "tt7286456",   // Joker
  "tt6751668", // Parasite
  "tt0110912",   // Pulp Fiction
  "tt0109830",   // Forrest Gump
  ];

// Get one movie from OMDb and convert it to your schema
const fetchMovie = async (id) => {
  const { data: m } = await axios.get("https://www.omdbapi.com/", {
    params: { apikey: process.env.OMDB_API_KEY, i: id, plot: "full" },
    timeout: 10000,
  });
  if (m.Response === "False") throw new Error(m.Error);

  const clean = (v) => (v && v !== "N/A" ? v : "");
  const list = (v) => (clean(v) ? v.split(", ") : []);
  const poster = clean(m.Poster);

  return {
    _id: id,
    id,
    title: m.Title,
    overview: clean(m.Plot) || "No description",
    poster_path: poster,
    backdrop_path: poster,
    genres: list(m.Genre).map((name) => ({ id: name, name })),
    casts: list(m.Actors).map((name) => ({ name, profile_path: "" })),
    release_date: clean(m.Released) ? new Date(m.Released).toLocaleDateString("en-CA") : "",
    original_language: list(m.Language)[0] || "",
    tagline: "",
    vote_average: Number(clean(m.imdbRating)) || 0,
    vote_count: Number(clean(m.imdbVotes).replaceAll(",", "")) || 0,
    runtime: parseInt(m.Runtime) || 0,
  };
};

// API to get the movies available for adding shows
export const getNowPlayingMovies = async (req, res) => {
  try {
    const results = await Promise.allSettled(IDS.map(fetchMovie));
    const movies = results.filter((r) => r.status === "fulfilled").map((r) => r.value);

    if (!movies.length) throw new Error(results[0]?.reason?.message || "No movies found");

    res.json({ success: true, movies });
  } catch (error) {
    console.error(error.message);
    res.json({ success: false, message: error.message });
  }
}

// API to add a new show to the database
export const addShow = async (req, res) => {
  try {
    const { movieId, showsInput, showPrice } = req.body;

    let movie = await Movie.findById(movieId);
    if (!movie) {
      movie = await Movie.create(await fetchMovie(movieId));
    }

    const showsToCreate = [];
    showsInput.forEach((show) => {
      show.time.forEach((time) => {
        showsToCreate.push({
          movie: movieId,
          showDateTime: new Date(`${show.date}T${time}:00+05:30`), // IST
          showPrice,
          occupiedSeats: {},
        });
      });
    });
    
    if (showsToCreate.length > 0) {
      await Show.insertMany(showsToCreate);
    }

    res.json({ success: true, message: "Show Added Successfully." });
  } catch (error) {
    console.error(error.message);
    res.json({ success: false, message: error.message });
  }
}

// API to get all movies that have upcoming shows
export const getShows = async (req, res) => {
  try {
    const shows = await Show.find({ showDateTime: { $gte: new Date() } })
      .populate("movie")
      .sort({ showDateTime: 1 });

    // one entry per movie
    const uniqueMovies = new Map(
      shows.filter((s) => s.movie).map((s) => [s.movie._id, s.movie])
    );

    res.json({ success: true, shows: [...uniqueMovies.values()] });
  } catch (error) {
    console.error(error.message);
    res.json({ success: false, message: error.message });
  }
}

// API to get a single movie with its upcoming show times
export const getShow = async (req, res) => {
  try {
    const { movieId } = req.params;
    const shows = await Show.find({ movie: movieId, showDateTime: { $gte: new Date() } })
      .sort({ showDateTime: 1 });
    const movie = await Movie.findById(movieId);
    const dateTime = {};

    shows.forEach((show) => {
      const date = show.showDateTime.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      if (!dateTime[date]) dateTime[date] = [];
      dateTime[date].push({ time: show.showDateTime, showId: show._id });
    });

    res.json({ success: true, movie, dateTime });
  } catch (error) {
    console.error(error.message);
    res.json({ success: false, message: error.message });
  }
}