import { defineStore } from 'pinia';
import type { RatedMovie } from '@/services/ranking';

export const useMovieStore = defineStore('movieStore', {
  state: () => ({
    movies: [] as RatedMovie[],
  }),
  actions: {
    setMovies(newMovies: RatedMovie[]) {
      this.movies = newMovies;
    },
    updateMovie(index: number, updatedMovie: RatedMovie) {
      this.movies[index] = { ...updatedMovie };
    },
    addMovie(movie: RatedMovie) {
      this.movies.push(movie);
    },
    removeMovie(index: number) {
      this.movies.splice(index, 1);
    },
    clearMovies() {
      this.movies = [];
    },
  },
  persist: true, // Enable persisted state
});
