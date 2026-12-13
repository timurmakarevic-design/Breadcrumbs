export type Source = "youtube" | "instagram" | "facebook" | "tiktok" | "web";

/** Šta je obrada mogla izvući iz linka. */
export interface Extracted {
  source: Source;
  canonicalUrl: string | null;
  title: string | null;
  author: string | null;
  postText: string | null;
  transcript: string | null;
  transcriptSource: "platform" | "speech_to_text" | null;
  /** Linkovi pronađeni u postu/opisu/stranici (sirovi, AI bira relevantne). */
  candidateLinks: string[];
  /** Šta nije uspjelo i čeka desktop aplikaciju. */
  missing: ("post_text" | "transcript")[];
}
