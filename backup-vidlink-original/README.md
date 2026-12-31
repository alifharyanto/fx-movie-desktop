# Backup Embed Original `vidlink.pro` (`fx-movie-desktop`)

Folder ini berisi cadangan utuh logika & komponen pemutar **Vidlink.pro** asli sebelum migrasi ke embed custom **`api-fx-movie`**.

## Isi Backup
- `VidlinkPlayer.tsx` → salinan asli `src/components/player/VidlinkPlayer.tsx` (Electron `<webview>` + polling `localStorage.vidLinkProgress` + fallback seek)
- `PlayerPage.tsx` → salinan asli `src/pages/PlayerPage.tsx` (overlay tombol kembali, rating Netflix, resume toast)
- `vidlink.ts` → salinan asli `src/services/vidlink.ts` (`buildVidlinkUrl`, parser `MEDIA_DATA`/`PLAYER_EVENT`, formatter waktu)

## Cara Mengembalikan ke `vidlink.pro`
Salin kembali ketiga file di folder ini ke lokasinya semula:
- `VidlinkPlayer.tsx` → `src/components/player/VidlinkPlayer.tsx`
- `PlayerPage.tsx` → `src/pages/PlayerPage.tsx`
- `vidlink.ts` → `src/services/vidlink.ts`

Lalu jalankan `npm run build` / `npm run dist:win`.
