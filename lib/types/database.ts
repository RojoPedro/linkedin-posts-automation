// Tipi DB per Outlinked v2
export type PostStatus = "pending" | "draft" | "scheduled" | "published" | "archived";

export type PollOption = {
  id: number;
  label: string;
  votes: number;
};

export type SponsoredCard = {
  sponsor_name: string;
  badge?: string;
  title: string;
  description: string;
  cta_text: string;
  cta_url: string;
  logo_url?: string;
};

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
  is_favorite: boolean;
  is_read: boolean;
  linkedin_post_id: string | null;
  published_at: string | null;
  // Header panel (sinistra UI)
  header_title: string | null;
  header_subtitle: string | null;
  // Meme (destra UI)
  meme_template_id: string | null;
  meme_template_name: string | null;
  meme_box_texts: string[] | null;
  meme_image_url: string | null;
  // Outlinked v2: Contenuto a 2 livelli + Engagement + Ads
  tldr: string[] | null;
  critical_analysis: string | null;
  takeaway: string | null;
  poll_question: string | null;
  poll_options: PollOption[] | null;
  sponsored_card: SponsoredCard | null;
  // Instagram Carousel
  instagram_carousel: InstagramCarousel | null;
  instagram_post_id: string | null;
  // Programmazione / Scheduling (QStash)
  scheduled_for: string | null;
  qstash_message_id: string | null;
};

export type InstagramTheme = "light" | "dark" | "royal";
export type InstagramTexture = "clean" | "grid" | "dots" | "editorial-lines" | "aurora-mesh";
export type InstagramSlideType = "cover" | "text" | "point" | "chart" | "takeaway" | "outro";

export interface InstagramChartItem {
  label: string;
  value: string;
  percentage?: number;
  highlight?: boolean;
}

export interface InstagramChartData {
  type: "bar" | "metric";
  metric_value?: string;
  metric_label?: string;
  metric_subtext?: string;
  items?: InstagramChartItem[];
}

export interface InstagramSlidePoint {
  title: string;
  description: string;
}

export interface InstagramSingleCta {
  title: string;
  subtitle?: string;
  action_text?: string;
}

export interface InstagramQuote {
  author: string;
  handle?: string;
  text: string;
}

export interface InstagramComparison {
  tag?: string;
  left_label: string;
  left_value: string;
  right_label: string;
  right_value: string;
}

export interface InstagramInsightPill {
  badge: string;
  text: string;
}

export interface InstagramSlide {
  id: string;
  type: InstagramSlideType;
  title: string;
  subtitle?: string;
  body?: string;
  points?: InstagramSlidePoint[];
  chart?: InstagramChartData;
  quote?: InstagramQuote;
  comparison?: InstagramComparison;
  insight?: InstagramInsightPill;
  takeaway?: string;
  cta?: InstagramSingleCta;
  meme_url?: string;
  theme?: InstagramTheme;
  texture?: InstagramTexture;
  title_offset_y?: number;
  content_offset_y?: number;
  title_font_size?: number;
}

export interface InstagramCarousel {
  theme: InstagramTheme;
  texture: InstagramTexture;
  slides: InstagramSlide[];
  caption: string;
  hashtags: string[];
}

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

type NewsletterSubscribersRow = {
  id: string;
  created_at: string;
  email: string;
  active: boolean;
  source: string | null;
  status: string;
  confirmation_token: string | null;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
};

type PostVotesRow = {
  id: string;
  created_at: string;
  post_id: string;
  option_id: number;
  ip_hash: string;
};

// Colonne nullable nel DB sono sempre opzionali in Insert (se omesse -> null).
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
          "id" | "created_at" | "updated_at" | "status" | "topic" | "is_favorite" | "is_read"
        >;
        Update: Partial<PostsRow>;
        Relationships: [];
      };
      linkedin_auth: {
        Row: LinkedinAuthRow;
        Insert: WithDefaults<LinkedinAuthRow, "id" | "updated_at">;
        Update: Partial<LinkedinAuthRow>;
        Relationships: [];
      };
      newsletter_subscribers: {
        Row: NewsletterSubscribersRow;
        Insert: WithDefaults<NewsletterSubscribersRow, "id" | "created_at" | "active">;
        Update: Partial<NewsletterSubscribersRow>;
        Relationships: [];
      };
      post_votes: {
        Row: PostVotesRow;
        Insert: WithDefaults<PostVotesRow, "id" | "created_at">;
        Update: Partial<PostVotesRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { post_status: PostStatus };
    CompositeTypes: Record<string, never>;
  };
};
