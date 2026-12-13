# Breadcrumbs

Kartoteka sačuvanih linkova s društvenih mreža i weba. Link se pošalje kroz Share na telefonu
(ili zalijepi na webu), a aplikacija ga obradi: kratak opis u jednoj rečenici, relevantni linkovi
iz posta, transkript (gdje postoji), povratak na originalni post i prijedlog teme.

Specifikacija i dogovori: `knowledge/claude/specifikacija.md` u projektu.

## Kako radi

- **Telefon → server:** Share šalje link na `/share` (Android, instalirana web aplikacija) ili
  `POST /api/links` s ličnim tokenom (iPhone Prečica). Server odmah uradi šta može bez prijave:
  - YouTube: naslov, kanal, opis s linkovima, transkript (ako YouTube ne blokira server).
  - Instagram (javni postovi): autor i opis. Transkript reelova radi desktop.
  - Facebook: trajna adresa posta iz share linka. Tekst i transkript radi desktop.
  - TikTok: opis i autor (oEmbed). Web stranice: tekst i linkovi.
- **AI (Claude):** kratak opis, izbor relevantnih linkova, tema iz korisnikovog stabla ili prijedlog nove teme.
- **Desktop (dolazi):** `GET /api/links?status=partial` vraća linkove kojima nešto fali,
  `POST /api/links/{id}/complete` šalje tekst posta, linkove i transkript, pa se link ponovo obradi.

## Pokretanje

1. Napravi Supabase projekt i u SQL editoru pokreni `supabase/migrations/0001_init.sql`.
2. Kopiraj `.env.example` u `.env.local` i popuni ključeve.
3. `npm install` pa `npm run dev`.

Deploy: Vercel (iste varijable okruženja). Obrada linka ide u pozadini (`after`), do 300 s.

## API (za Prečicu i desktop)

Svi zahtjevi: `Authorization: Bearer lk_…` (token iz Postavki).

| Metoda | Putanja | Opis |
|---|---|---|
| POST | `/api/links` | `{ "url"?: string, "text"?: string }` sačuvaj link |
| GET | `/api/links?status=partial` | linkovi koji čekaju desktop |
| POST | `/api/links/{id}/complete` | `{ postText?, transcript?, transcriptSource?, candidateLinks?, title?, author? }` |
| POST | `/api/links/{id}/reprocess` | ponovna obrada |
