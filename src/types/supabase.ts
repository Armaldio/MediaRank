export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      comparisons: {
        Row: {
          id: string
          user_id: string
          winner_trakt_id: number
          winner_title: string
          winner_year: number
          winner_poster_url: string | null
          winner_tmdb_id: number | null
          winner_imdb_id: string | null
          loser_trakt_id: number
          loser_title: string
          loser_year: number
          loser_poster_url: string | null
          loser_tmdb_id: number | null
          loser_imdb_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          winner_trakt_id: number
          winner_title: string
          winner_year: number
          winner_poster_url?: string | null
          winner_tmdb_id?: number | null
          winner_imdb_id?: string | null
          loser_trakt_id: number
          loser_title: string
          loser_year: number
          loser_poster_url?: string | null
          loser_tmdb_id?: number | null
          loser_imdb_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          winner_trakt_id?: number
          winner_title?: string
          winner_year?: number
          winner_poster_url?: string | null
          winner_tmdb_id?: number | null
          winner_imdb_id?: string | null
          loser_trakt_id?: number
          loser_title?: string
          loser_year?: number
          loser_poster_url?: string | null
          loser_tmdb_id?: number | null
          loser_imdb_id?: string | null
          created_at?: string
        }
      }
      user_preferences: {
        Row: {
          id: string
          user_id: string
          trakt_username: string | null
          theme: string
          last_sync_date: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          trakt_username?: string | null
          theme?: string
          last_sync_date?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          trakt_username?: string | null
          theme?: string
          last_sync_date?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}