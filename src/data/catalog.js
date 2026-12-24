import episodeData from "./episodes.json";
import movieData from "./movies.json";
import seriesData from "./series.json";
import trueStoryData from "./trueStories.json";
import universeData from "./universes.json";

export const movies = movieData;
export const trueStoryMovies = trueStoryData;
export const universes = universeData;

export const books = [
  ["The Shining", "Stephen King"],
  ["It", "Stephen King"],
  ["House of Leaves", "Mark Z. Danielewski"],
  ["The Haunting of Hill House", "Shirley Jackson"],
  ["Salem's Lot", "Stephen King"],
  ["Pet Sematary", "Stephen King"],
  ["Dracula", "Bram Stoker"],
  ["The Exorcist", "William Peter Blatty"],
  ["The Stand", "Stephen King"],
  ["The Shadow over Innsmouth", "H. P. Lovecraft"],
  ["Frankenstein", "Mary Shelley"],
  ["At the Mountains of Madness", "H. P. Lovecraft"],
  ["Silence of the Lambs", "Thomas Harris"],
  ["I Am Legend", "Richard Matheson"],
  ["Hell House", "Richard Matheson"],
  ["The Ruins", "Scott Smith"],
  ["Rosemary's Baby", "Ira Levin"],
  ["The Fisherman", "John Langan"],
  ["World War Z", "Max Brooks"],
  ["Misery", "Stephen King"],
  ["American Psycho", "Bret Easton Ellis"],
  ["Let the Right One In", "John Ajvide Lindqvist"],
  ["Blood Meridian", "Cormac McCarthy"],
  ["Ghost Story", "Peter Straub"],
  ["The Troop", "Nick Cutter"]
].map(([title, author], index) => ({
  id: `book-${index + 1}`,
  title,
  author,
  image: `book${index + 1} cover.jpg`,
  description: "A chilling tale of suspense and terror from the world of horror fiction."
}));

function withEpisodes(series, category) {
  return {
    ...series,
    category,
    episodes: (episodeData[series.id] || []).map(({ title, audio, description }) => [title, audio, description])
  };
}

export const stories = seriesData.stories.map((series) => withEpisodes(series, "Audio story"));
export const podcasts = seriesData.podcasts.map((series) => withEpisodes(series, "Podcast"));
