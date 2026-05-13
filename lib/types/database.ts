// Tipi DB minimi, scritti a mano per ora.
// In futuro generabili con: `supabase gen types typescript --linked > lib/types/database.ts`
//
// NOTA: usiamo `type` invece di `interface` perche' Supabase richiede che ogni
// Row estenda Record<string, unknown>, e le interface in TS NON soddisfano
// quel vincolo (gli alias type si').

export type PostStatus = "pending" | "draft" | "published" | "archived";

type SourcesRow = {
  id: string;
  created_at: string;
  name: string;
  rss_url: string;
  active: boolean;
  category: string;
  last_fetched_at: string | null;
  last_entry_guid: string | null;
};

type PostsRow = {
  id: string;
  created_at: string;
  updated_at: string;
  source_id: string | null;
  source_text: string;
  source_url: string | null;
  source_title: string | null;
  source_pub_date: string | null;
  topic: string;
  generated_post: string | null;
  status: PostStatus;
  linkedin_post_id: string | null;
  published_at: string | null;
  current_likes: number;
  current_comments: number;
  last_scraped_at: string | null;
};

type PostSnapshotsRow = {
  id: string;
  post_id: string;
  snapshot_date: string;
  likes: number;
  comments: number;
  impressions: number | null;
  created_at: string;
};

type ProfileSnapshotsRow = {
  id: string;
  snapshot_date: string;
  followers: number | null;
  connections: number | null;
  profile_views_7d: number | null;
  search_appearances: number | null;
  created_at: string;
};

type DailyAnalyticsRow = {
  id: string;
  date: string;
  daily_interactions_delta: number;
  daily_new_likes: number;
  daily_new_comments: number;
  posts_published_today: number;
  is_mock: boolean;
  created_at: string;
};

type LinkedinAuthRow = {
  id: number;
  access_token: string;
  refresh_token: string | null;
  person_urn: string;
  expires_at: string;
  name: string | null;
  email: string | null;
  updated_at: string;
};

// Colonne nullable nel DB sono sempre opzionali in Insert (se omesse -> null).
// Le `DefaultKeys` sono colonne con default (id, timestamps, ecc.).
type NullableKeys<T> = { [K in keyof T]: null extends T[K] ? K : never }[keyof T];
type WithDefaults<T, DefaultKeys extends keyof T> = Omit<
  T,
  DefaultKeys | NullableKeys<T>
> &
  Partial<Pick<T, DefaultKeys | NullableKeys<T>>>;

export type Database = {
  public: {
    Tables: {
      sources: {
        Row: SourcesRow;
        Insert: WithDefaults<SourcesRow, "id" | "created_at" | "active" | "category">;
        Update: Partial<SourcesRow>;
        Relationships: [];
      };
      posts: {
        Row: PostsRow;
        Insert: WithDefaults<
          PostsRow,
          | "id"
          | "created_at"
          | "updated_at"
          | "current_likes"
          | "current_comments"
          | "status"
          | "topic"
        >;
        Update: Partial<PostsRow>;
        Relationships: [];
      };
      post_snapshots: {
        Row: PostSnapshotsRow;
        Insert: WithDefaults<PostSnapshotsRow, "id" | "created_at">;
        Update: Partial<PostSnapshotsRow>;
        Relationships: [];
      };
      profile_snapshots: {
        Row: ProfileSnapshotsRow;
        Insert: WithDefaults<ProfileSnapshotsRow, "id" | "created_at">;
        Update: Partial<ProfileSnapshotsRow>;
        Relationships: [];
      };
      daily_analytics: {
        Row: DailyAnalyticsRow;
        Insert: WithDefaults<DailyAnalyticsRow, "id" | "created_at" | "is_mock">;
        Update: Partial<DailyAnalyticsRow>;
        Relationships: [];
      };
      linkedin_auth: {
        Row: LinkedinAuthRow;
        Insert: WithDefaults<LinkedinAuthRow, "id" | "updated_at">;
        Update: Partial<LinkedinAuthRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { post_status: PostStatus };
    CompositeTypes: Record<string, never>;
  };
};
