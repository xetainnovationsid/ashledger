import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { cleanVersionLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { pecahBaris, type ReportFigures, type ReportModel } from "@/lib/pdf/report-model";

const C = {
  black: "#000000",
  white: "#ffffff",
  dark: "#1a1a1a",
  text: "#333333",
  muted: "#666666",
  light: "#f5f5f5",
  border: "#cccccc",
  lightBorder: "#e0e0e0",
};

const s = StyleSheet.create({
  page: {
    padding: 40,
    paddingTop: 50,
    paddingBottom: 60,
    fontSize: 10,
    color: C.text,
    fontFamily: "Helvetica",
    lineHeight: 1.5,
    backgroundColor: C.white,
  },
  headerSection: {
    marginBottom: 24,
    paddingBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: C.black,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  headerLeft: {
    flex: 1,
  },
  logoBox: {
    width: 60,
    height: 60,
    borderWidth: 2,
    borderColor: C.black,
    padding: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  logoText: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: C.black,
  },
  brand: { fontSize: 8, color: C.muted, fontFamily: "Helvetica-Bold", letterSpacing: 0.5, marginBottom: 2 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 3, color: C.black, lineHeight: 1.3 },
  sub: { fontSize: 9, color: C.muted, marginBottom: 0, lineHeight: 1.4 },
  h2: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    marginTop: 14,
    marginBottom: 8,
    color: C.black,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  h3: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 4, color: C.text },
  notice: {
    backgroundColor: C.light,
    color: C.text,
    padding: 8,
    marginBottom: 10,
    borderRadius: 0,
    borderLeftWidth: 3,
    borderLeftColor: C.black,
    fontSize: 9,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: C.lightBorder,
    paddingVertical: 5,
  },
  rowLabel: { width: "28%", color: C.muted, fontSize: 9, fontFamily: "Helvetica-Bold" },
  rowValue: { width: "72%", fontFamily: "Helvetica", color: C.text, fontSize: 10 },
  card: {
    borderWidth: 0.5,
    borderColor: C.border,
    borderRadius: 0,
    padding: 10,
    marginBottom: 10,
    backgroundColor: C.white,
  },
  cardStrong: { borderTopWidth: 1.5, borderTopColor: C.black, paddingTop: 10 },
  cardSoft: { backgroundColor: C.light },
  cardTitle: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 6, color: C.text },
  muted: { color: C.muted, fontSize: 9 },
  range: { flexDirection: "row", marginVertical: 6, gap: 12 },
  rangeCell: { flex: 1, paddingRight: 6 },
  rangeCellLabel: { color: C.muted, fontSize: 8, marginBottom: 2 },
  rangeCellValue: { fontFamily: "Helvetica-Bold", color: C.text, fontSize: 10 },
  strong: { fontFamily: "Helvetica-Bold", color: C.black },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  photo: { width: "30%", borderRadius: 0, overflow: "hidden" },
  photoImg: { width: "100%", height: 90, objectFit: "cover", borderWidth: 0.5, borderColor: C.border },
  photoCaption: { fontSize: 8, color: C.muted, marginTop: 2, lineHeight: 1.3 },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 40,
    right: 40,
    fontSize: 8,
    color: C.muted,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.5,
    borderTopColor: C.border,
    paddingTop: 6,
  },
  bullet: { marginBottom: 4, marginLeft: 4 },
  divider: { height: 0.5, backgroundColor: C.border, marginVertical: 6 },
  qrSection: { marginTop: 12, flexDirection: "row", gap: 12, alignItems: "center" },
  qrBox: { width: 90, height: 90, borderWidth: 1, borderColor: C.border, padding: 4, backgroundColor: C.white },
  qrImage: { width: "100%", height: "100%" },
  qrText: { flex: 1 },
  qrLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.muted, marginBottom: 3, textTransform: "uppercase" },
  qrValue: { fontSize: 10, fontFamily: "Helvetica-Bold", color: C.black, lineHeight: 1.3 },
});

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={s.row} wrap={false}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={s.rowValue}>{value}</Text>
  </View>
);

const RangeRow = ({ range }: { range: { min: number; tengah: number; max: number } }) => (
  <View style={s.range}>
    <View style={s.rangeCell}>
      <Text style={s.rangeCellLabel}>Minimum</Text>
      <Text style={s.muted}>{formatRupiah(range.min)}</Text>
    </View>
    <View style={s.rangeCell}>
      <Text style={s.rangeCellLabel}>Nilai tengah</Text>
      <Text style={s.rangeCellValue}>{formatRupiah(range.tengah)}</Text>
    </View>
    <View style={s.rangeCell}>
      <Text style={s.rangeCellLabel}>Maksimum</Text>
      <Text style={s.muted}>{formatRupiah(range.max)}</Text>
    </View>
  </View>
);

/** Loss range, value before the incident and asset saved for a group or for the whole incident. */
const Figures = ({ title, f, strong = false }: { title: string; f: ReportFigures; strong?: boolean }) => (
  <View style={[s.card, strong ? s.cardStrong : s.cardSoft]} wrap={false}>
    <Text style={s.cardTitle}>{title}</Text>
    <View style={s.divider} />
    <Text style={{ marginBottom: 6, fontSize: 9, color: C.muted }}>Estimasi kerugian:</Text>
    <RangeRow range={f.kerugian} />
    <View style={s.divider} />
    <View style={{ marginVertical: 4 }}>
      <Text style={{ marginBottom: 3 }}>Nilai sebelum kejadian: <Text style={s.strong}>{formatRupiah(f.sebelum)}</Text></Text>
      <Text style={{ marginBottom: 3 }}>
        Aset diselamatkan: <Text style={s.strong}>{formatRupiah(f.selamat.tengah)}</Text>
        <Text style={s.muted}> (rentang {formatRupiah(f.selamat.min)} - {formatRupiah(f.selamat.max)})</Text>
      </Text>
      {f.final !== null
        ? <Text style={{ marginTop: 2 }}>Nilai final tervalidasi: <Text style={{ ...s.strong, fontSize: 11 }}>{formatRupiah(f.final)}</Text></Text>
        : <Text style={s.muted}>Nilai final belum ditetapkan seluruhnya.</Text>}
    </View>
  </View>
);

/** Per-incident report (call as a function: react-pdf needs the Document element itself, not a wrapper component): summary, breakdown, photos, range, basis, validator and a short methodology. */
export function ReportDocument({ m }: { m: ReportModel }) {
  return (
    <Document title={`Laporan penilaian dampak - ${m.judul}`} author="Ashledger" subject="Penilaian dampak kebakaran">
      <Page size="A4" style={s.page}>
        <View style={s.headerSection}>
          <View style={s.logoBox}>
            <Text style={s.logoText}>A</Text>
          </View>
          <View style={s.headerLeft}>
            <Text style={s.brand}>ASHLEDGER</Text>
            <Text style={s.title}>Laporan Penilaian Dampak Kebakaran</Text>
            <Text style={s.sub}>{m.judul}</Text>
            <Text style={s.sub}>Dicetak {m.dibuatPada}</Text>
          </View>
        </View>

        {m.dataContoh ? <Text style={s.notice}>⚠ DATA CONTOH. Kejadian ini adalah data rekaan untuk demonstrasi dan bukan catatan kejadian sesungguhnya.</Text> : null}

        <Text style={s.h2}>Ringkasan Kejadian</Text>
        <View style={{ ...s.card, ...s.cardSoft, marginBottom: 12 }}>
          {m.ringkasan.map((r) => <Row key={r.label} label={r.label} value={r.nilai} />)}
        </View>

        <Text style={s.h2}>Perkiraan Kerugian Materiil</Text>
        <Text style={{ ...s.muted, marginBottom: 8 }}>
          Bangunan dan isi dihitung terpisah dengan subtotal masing-masing. Hasil ditampilkan sebagai rentang
          menurut data referensi <Text style={s.strong}>{String.fromCharCode(0x201c)}{cleanVersionLabel(m.referensi.label)}{String.fromCharCode(0x201d)}</Text>.
        </Text>

        {m.kelompok.length === 0 ? <Text style={[s.muted, { marginTop: 6 }]}>Belum ada komponen yang dapat dihitung.</Text> : null}
        {m.kelompok.map((g) => (
          <View key={g.label}>
            <Text style={s.h3}>{g.label}</Text>
            {g.komponen.map((c, i) => (
              <View key={i} style={[s.card, s.cardSoft]} wrap={false}>
                <Text style={s.cardTitle}>{c.judul}</Text>
                {c.ditaksir ? (
                  <>
                    <Text style={{ ...s.muted, marginBottom: 4 }}>Basis: <Text style={s.strong}>{c.basis ?? "belum dipilih"}</Text> · {c.verifikasi}</Text>
                    {c.rentang ? (
                      <>
                        <View style={s.divider} />
                        <RangeRow range={c.rentang} />
                      </>
                    ) : null}
                    {c.rincian.length > 0 ? (
                      <>
                        <View style={s.divider} />
                        <Text style={{ fontSize: 9, color: C.muted, marginBottom: 4 }}>Perhitungan:</Text>
                        {c.rincian.map((l, j) => (
                          <View key={j} style={{ marginBottom: 3, paddingLeft: 6 }}>
                            <Text style={{ fontSize: 9 }}>{l.label}: <Text style={s.muted}>{l.rumus}</Text></Text>
                            <Text style={{ ...s.muted, fontSize: 9 }}>= {l.nilai}</Text>
                          </View>
                        ))}
                      </>
                    ) : null}
                    {c.sebelum ? (
                      <>
                        <View style={s.divider} />
                        <Text style={{ marginBottom: 2 }}>
                          Nilai sebelum kejadian: <Text style={s.strong}>{c.sebelum}</Text>
                        </Text>
                        <Text style={{ ...s.muted, fontSize: 9, marginBottom: 2 }}>{c.sebelumManual ? "diisi manual" : "dihitung otomatis"}</Text>
                        {c.selamat ? (
                          <Text style={{ fontSize: 9, marginBottom: 2 }}>
                            Aset diselamatkan: <Text style={s.strong}>{formatRupiah(c.selamat.tengah)}</Text>
                            <Text style={s.muted}> (rentang {formatRupiah(c.selamat.min)} - {formatRupiah(c.selamat.max)})</Text>
                          </Text>
                        ) : null}
                      </>
                    ) : null}
                    {c.pembanding ? (
                      <Text style={{ ...s.muted, fontSize: 9, marginTop: 2 }}>
                        Pembanding: <Text style={s.strong}>{c.pembanding}</Text>
                      </Text>
                    ) : null}
                    {c.final ? (
                      <>
                        <View style={s.divider} />
                        <Text style={{ marginTop: 2 }}>
                          Nilai final: <Text style={{ ...s.strong, fontSize: 11 }}>{c.final.nilai}</Text>
                        </Text>
                        <Text style={{ ...s.muted, fontSize: 9 }}>Ditetapkan {c.final.oleh}, {c.final.tanggal}</Text>
                        {c.final.alasanRevisi ? <Text style={{ ...s.muted, fontSize: 9, marginTop: 1 }}>Alasan revisi: {c.final.alasanRevisi}</Text> : null}
                      </>
                    ) : <Text style={[s.muted, { marginTop: 3 }]}>Nilai final belum ditetapkan.</Text>}
                  </>
                ) : (
                  <Text style={{ color: C.text }}>
                    ✗ Tidak ditaksir
                    <Text style={s.muted}> — {c.alasanTidakDitaksir}</Text>
                  </Text>
                )}
              </View>
            ))}
            {g.jumlahDitaksir > 0 ? <Figures title={`Subtotal ${g.label}`} f={g} /> : null}
          </View>
        ))}

        {m.total ? <Figures title="Total Kerugian Materiil" f={m.total} strong /> : null}
        {m.total ? <Text style={[s.muted, { marginBottom: 6, fontSize: 9 }]}>Total menjumlahkan semua kelompok di atas. Aset diselamatkan = nilai sebelum kejadian dikurangi kerugian. Kerugian tidak langsung tidak termasuk dalam estimasi ini.</Text> : null}

        {m.tidakDitaksir.length > 0 ? (
          <View style={[s.card, s.cardSoft]} wrap={false}>
            <Text style={{ ...s.strong, marginBottom: 4, fontSize: 11 }}>⊙ Tidak ditaksir (keputusan tercatat)</Text>
            <View style={s.divider} />
            {m.tidakDitaksir.map((t) => <Text key={t.judul} style={s.bullet}>• {t.judul}: <Text style={s.muted}>{t.alasan}</Text></Text>)}
          </View>
        ) : null}

        {m.catatanTidakLangsung !== "" ? (
          <View style={[s.card, s.cardSoft]} wrap={false}>
            <Text style={{ ...s.strong, marginBottom: 4, fontSize: 11 }}>≈ Kerugian tidak langsung (dicatat, tidak termasuk estimasi)</Text>
            <View style={s.divider} />
            <Text style={{ marginBottom: 3, lineHeight: 1.4 }}>{m.catatanTidakLangsung}</Text>
            <Text style={s.muted}>Catatan ini tidak disertakan dalam angka kerugian materiil di atas.</Text>
          </View>
        ) : null}

        <Text style={s.h2}>Validasi</Text>
        {m.validasi ? (
          <View style={[s.card, { backgroundColor: "#f0f4f9" }]}>
            <Row label="Status" value={m.validasi.status} />
            <Row label="Validator" value={m.validasi.validator} />
            <Row label="Tanggal" value={m.validasi.tanggal} />
          </View>
        ) : <Text style={s.muted}>⊘ Belum divalidasi</Text>}

        {m.verifikasi ? (
          <>
            <Text style={s.h2}>Verifikasi Keaslian</Text>
            <View style={[s.card, s.cardSoft]} wrap={false}>
              <View style={s.qrSection}>
                <View style={s.qrBox}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
                  <Image src={m.verifikasi.qrDataUrl} style={s.qrImage} />
                </View>
                <View style={s.qrText}>
                  <Text style={s.qrLabel}>Nomor Berkas</Text>
                  <Text style={s.qrValue}>{m.verifikasi.nomor}</Text>
                  <Text style={[s.muted, { marginTop: 6, fontSize: 8, lineHeight: 1.4 }]}>
                    Pindai kode QR atau buka alamat di bawah untuk memeriksa keaslian dan status berkas ini.
                  </Text>
                  {pecahBaris(m.verifikasi.url, 48).map((baris, i) => (
                    <Text key={i} style={{ fontFamily: "Courier", fontSize: 7, color: C.text }}>{baris}</Text>
                  ))}
                  <Text style={[s.muted, { marginTop: 6, fontSize: 8, lineHeight: 1.4 }]}>
                    Bila data kejadian berubah setelah berkas diterbitkan, halaman verifikasi akan menampilkan status berubah atau dibatalkan.
                  </Text>
                </View>
              </View>
            </View>
          </>
        ) : null}

        {m.catatan.length > 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={{ ...s.strong, marginBottom: 4 }}>Catatan & Diskusi</Text>
            {m.catatan.map((c, i) => (
              <View key={i} style={{ marginBottom: 4, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: C.border }}>
                <Text style={{ fontSize: 9, ...s.strong }}>
                  {c.oleh} · <Text style={s.muted}>{c.waktu}</Text>
                </Text>
                <Text style={{ fontSize: 9, lineHeight: 1.4, marginTop: 1 }}>{c.isi}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {m.foto.length > 0 ? (
          <>
            <Text style={s.h2} break>Foto Bukti</Text>
            <View style={s.photoGrid}>
              {m.foto.map((f, i) => (
                <View key={i} style={s.photo} wrap={false}>
                  <View style={{ borderRadius: 0, overflow: "hidden" }}>
                    {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
                    <Image src={f.dataUrl} style={s.photoImg} />
                  </View>
                  <Text style={s.photoCaption}>{f.keterangan || "Tanpa keterangan"}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={s.h2}>Metodologi singkat</Text>
        {m.metodologi.map((t, i) => <Text key={i} style={s.bullet}>- {t}</Text>)}
        <Text style={[s.notice, { marginTop: 6 }]}>
          Data referensi: {cleanVersionLabel(m.referensi.label)} · status {m.referensi.status}. {m.referensi.sumber}
        </Text>

        <View style={s.footer} fixed>
          <Text>Ashledger · {m.judul}</Text>
          <Text render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
