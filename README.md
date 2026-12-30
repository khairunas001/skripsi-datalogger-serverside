
# Skripsi Data Logger - Server Side

Proyek ini adalah **server side** untuk data logger yang berfungsi menerima data suhu dari Arduino dan menyimpannya ke database. Proyek ini dibangun menggunakan **Node.js** dan **Express**, serta menggunakan **Sequelize** sebagai ORM untuk manajemen database.

## Fitur
- Menerima data suhu dari Arduino melalui endpoint API.
- Menyimpan data suhu ke dalam database.
- Menampilkan data suhu melalui endpoint API.

## Persyaratan Sistem
- **Node.js** (v14.x atau lebih baru)
- **npm** (v6.x atau lebih baru)
- Database **PostgresSQL** atau **MariaDB**

## Instalasi

1. **Clone repository** ini:
    ```bash
    git clone https://github.com/username/repository.git
    ```

2. Masuk ke direktori proyek:
    ```bash
    cd skripsi-datalogger-serverside-main
    ```

3. Instal dependensi menggunakan npm:
    ```bash
    npm install
    ```

4. Jalankan migrasi database sebelum menjalankan aplikasi:
    ```bash
    npx sequelize db:migrate
    ```

## Konfigurasi
Atur konfigurasi database di `config/config.json` sesuai dengan environment yang digunakan (development, test, atau production).

Contoh konfigurasi database:

```json
{
  "development": {
    "username": "root",
    "password": null,
    "database": "database_name",
    "host": "127.0.0.1",
    "dialect": "postgres"
  },
  "test": {
    "username": "root",
    "password": null,
    "database": "database_test",
    "host": "127.0.0.1",
    "dialect": "my"
  },
  "production": {
    "username": "root",
    "password": null,
    "database": "database_production",
    "host": "127.0.0.1",
    "dialect": "my"
  }
}
```

## Migrasi Database
Jalankan migrasi untuk membuat tabel yang dibutuhkan di database:

```bash
npx sequelize db:migrate
```

## Menjalankan Aplikasi

Untuk menjalankan aplikasi dalam mode development, gunakan perintah berikut:

```bash
npm run dev
```

Aplikasi ini akan berjalan pada port yang diatur di file konfigurasi atau pada default port `3000`.

## Penanganan Waktu (UTC)

- Timestamp kanonik disimpan di kolom `recorded_at` (PostgreSQL `TIMESTAMPTZ`) dalam UTC.
- Kolom lama `tanggal` dan `waktu` tetap diisi dari `recorded_at` dalam UTC agar endpoint lama tetap kompatibel.
- Migrasi `20261230100000-add-recorded-at-to-logger-pv-svs.js` menambahkan kolom `recorded_at` dan mengonversi data lama yang tersimpan dalam WIB (`Asia/Jakarta`, UTC+7) ke UTC.
- Frontend menampilkan waktu sesuai time zone pilihan pengguna dan mengirim rentang filter dalam ISO 8601 UTC.

## Endpoint API

Semua waktu pada API menggunakan UTC.

1. **POST /loggers**
   Menyimpan data suhu. Field wajib: `suhu`, `sv`, dan `recorded_at` (ISO 8601 dengan timezone, misalnya `2026-12-30T07:10:00Z` atau `2026-12-30T14:10:00+07:00`). Format lama `tanggal` + `waktu` masih diterima dan ditafsirkan sebagai UTC.
   Contoh request:
   ```bash
   curl -X POST http://localhost:3000/loggers \
     -H "Content-Type: application/json" \
     -d '{"recorded_at":"2026-12-30T07:10:00Z","suhu":29.5,"sv":30}'
   ```

2. **GET /loggers**
   Mengambil 30 data terbaru berdasarkan `recorded_at`.
   Contoh request:
   ```bash
   curl http://localhost:3000/loggers
   ```

3. **GET /loggers/currentvalue**
   Mengambil satu data terbaru untuk Process Value dan Set Value.

4. **GET /loggers/logs-by-date?tanggal=YYYY-MM-DD**
   Mengambil data pada tanggal UTC tertentu.

5. **GET /loggers/logs-by-time?waktu=HH:MM:SS**
   Mengambil data pada jam UTC tertentu.

6. **GET /loggers/logs-by-date-and-time-range**
   Mengambil data dalam rentang waktu inklusif, diurutkan dari yang paling lama. Gunakan `start` dan `end` dalam ISO 8601 dengan timezone. Fallback lama `tanggal`, `waktu_awal`, dan `waktu_akhir` ditafsirkan sebagai UTC.
   Contoh request:
   ```bash
   curl "http://localhost:3000/loggers/logs-by-date-and-time-range?start=2026-12-30T07:10:00Z&end=2026-12-30T07:20:00Z"
   ```

7. **DELETE /loggers/:id**
   Menghapus data berdasarkan ID.

## Struktur Proyek

- `controllers/`: Berisi logika bisnis aplikasi dan menangani request.
- `models/`: Berisi definisi model database, menggunakan Sequelize.
- `routes/`: Berisi routing untuk API yang menghubungkan endpoint dengan controller.
- `migrations/`: Berisi skrip migrasi database untuk membuat atau memodifikasi tabel.

## Catatan Tambahan

- Pastikan database PostgresSQL atau MariaDB sudah berjalan sebelum menjalankan aplikasi.
- Pastikan untuk mengatur konfigurasi database dengan benar di `config/config.json` sebelum memulai aplikasi.
