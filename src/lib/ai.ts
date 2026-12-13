import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import type { Extracted } from "./extract";

/** Bez ANTHROPIC_API_KEY aplikacija radi bez AI: nema opisa ni prijedloga teme. */
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);
let client: Anthropic | null = null;

const ResultSchema = z.object({
  summary: z.string().describe("Jedna kratka rečenica: o čemu je post i šta korisnik iz njega dobija."),
  links: z
    .array(
      z.object({
        url: z.string(),
        label: z.string().describe("Kratka oznaka, npr. 'Tutorial (YouTube)', 'Download skripte'"),
        kind: z.enum(["tutorial", "download", "tool", "source", "product", "other"]),
      }),
    )
    .describe("Samo relevantni linkovi iz liste kandidata, najvažniji prvi. Bez linkova na profile, pretplatu, Discord i slično."),
  topic_ids: z.array(z.string()).describe("Id-jevi postojećih tema u koje link spada (može više). Prazno ako nijedna ne odgovara."),
  new_topic_path: z
    .string()
    .nullable()
    .describe("Ako nijedna postojeća tema ne odgovara: putanja nove teme, npr. 'Adobe › After Effects › Skripte'. Inače null."),
});

export type AiResult = z.infer<typeof ResultSchema>;

const SYSTEM = `Ti sortiraš sačuvane linkove u ličnu kartoteku.
Dobiješ podatke o jednom sačuvanom linku i stablo korisnikovih tema.

Pravila:
- Sažetak je JEDNA kratka rečenica, bez uvoda i bez prepričavanja. Piši na jeziku: {LANG}.
- Iz liste kandidata izaberi samo linkove koji su sadržaj posta (tutorial, download, alat, izvor). Ne izmišljaj linkove.
- Tema: biraj iz postojećeg stabla, i to najuži odgovarajući nivo. Link može biti u više tema ako se stvarno tiče više njih.
- Ako nijedna postojeća tema ne odgovara, predloži novu putanju. Koristi postojeće roditeljske teme gdje odgovaraju, i nazive na jeziku korisnika.
- Ako nema dovoljno podataka (npr. post nije dostupan), napiši to u sažetku jednom rečenicom i ipak predloži temu po onome što znaš.`;

function clip(s: string | null, n: number) {
  if (!s) return "(nema)";
  return s.length > n ? s.slice(0, n) + " …[skraćeno]" : s;
}

export async function analyzeLink(
  data: Extracted & { originalUrl: string; sharedText?: string | null },
  topicPaths: { id: string; path: string }[],
  language = process.env.SUMMARY_LANGUAGE ?? "bosanski",
): Promise<AiResult | null> {
  const userContent = [
    `Izvor: ${data.source}`,
    `Link: ${data.canonicalUrl ?? data.originalUrl}`,
    `Naslov: ${data.title ?? "(nema)"}`,
    `Autor: ${data.author ?? "(nema)"}`,
    data.sharedText ? `Tekst koji je stigao uz Share:\n${clip(data.sharedText, 2000)}` : null,
    `Tekst posta / opis:\n${clip(data.postText, 20000)}`,
    `Transkript:\n${clip(data.transcript, 60000)}`,
    `Kandidati za linkove:\n${data.candidateLinks.slice(0, 150).join("\n") || "(nema)"}`,
    `Postojeće teme (id: putanja):\n${topicPaths.map((t) => `${t.id}: ${t.path}`).join("\n") || "(korisnik još nema tema)"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  if (!aiEnabled()) return null;
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(ResultSchema) },
    system: SYSTEM.replace("{LANG}", language),
    messages: [{ role: "user", content: userContent }],
  });

  if (response.stop_reason === "refusal") return null;
  const parsed = response.parsed_output;
  if (!parsed) return null;

  // Zadrži samo linkove koji su stvarno bili među kandidatima i teme koje postoje
  const candidates = new Set(data.candidateLinks);
  const known = new Set(topicPaths.map((t) => t.id));
  return {
    ...parsed,
    links: parsed.links.filter((l) => candidates.has(l.url)),
    topic_ids: parsed.topic_ids.filter((id) => known.has(id)),
  };
}
