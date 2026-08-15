# Jiu-Jitsu Scoring System

Website scoring real-time untuk pertandingan Jiu-Jitsu dengan dua mode:

- **Fighting System** — default 3:00
  - Waza-ari +1
  - Ippon +2
  - Ippon Sempurna +3
  - Osaekomi 15 detik = +2
  - Shido: 1 poin untuk lawan; setiap 3 Shido dikonversi menjadi Chui
  - Chui: 3 poin untuk lawan; 2 Chui = automatic win
  - Full Ippon: Parts 1, 2, 3 masing-masing mencapai Ippon/Ippon Sempurna
  - Medical time 2:00
  - Challenge 1 per corner per match

- **Newaza** — default 5:00
  - +2, +3, +4
  - Advantage +1
  - Penalty ke-2: +1 Advantage untuk lawan
  - Penalty ke-3: +2 poin untuk lawan
  - Penalty ke-4: automatic win lawan (50-0)
  - Submission = operator pilih corner pemenang
  - Medical time 2:00
  - Challenge 1 per corner per match

## Menjalankan

1. Install Node.js.
2. Buka terminal pada folder proyek.
3. Jalankan `npm install`.
4. Jalankan `npm start`.
5. Buka `http://localhost:3000`.

### Public Display

Untuk layar TV/proyektor, buka:

`http://IP-KOMPUTER-OPERATOR:3000/?view=display`

Semua perangkat yang berada di jaringan yang sama dapat melihat skor secara real-time. Untuk penggunaan melalui internet, deploy server ini ke hosting yang mendukung Node.js + WebSocket/Socket.IO.

## Catatan aturan

Tampilan dan logika dibuat mengikuti spesifikasi yang diberikan. "Full Ippon" dianggap tercapai jika Part 1, Part 2, dan Part 3 masing-masing telah mencapai minimal nilai Ippon (2).
