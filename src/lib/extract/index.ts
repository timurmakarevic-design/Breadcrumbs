import { extractFacebook } from "./facebook";
import { extractInstagram } from "./instagram";
import { extractTiktok } from "./tiktok";
import type { Extracted } from "./types";
import { detectSource, stripTracking } from "./urls";
import { extractWeb } from "./web";
import { extractYoutube } from "./youtube";

export type { Extracted, Source } from "./types";
export { detectSource } from "./urls";

/** Brza obrada na serveru: uzmi šta se može bez prijave. */
export async function extract(url: string): Promise<Extracted> {
  const clean = stripTracking(url);
  switch (detectSource(clean)) {
    case "youtube":
      return extractYoutube(clean);
    case "instagram":
      return extractInstagram(clean);
    case "facebook":
      return extractFacebook(url); // originalni link, preusmjerenje treba sve parametre
    case "tiktok":
      return extractTiktok(clean);
    default:
      return extractWeb(clean);
  }
}
