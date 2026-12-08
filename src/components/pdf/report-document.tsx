import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { cleanVersionLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import type { ReportFigures, ReportModel } from "@/lib/pdf/report-model";

const C = {
  ink: "#1a2332",
  muted: "#5c6d7f",
  line: "#dce4ed",
  primary: "#0d47a1",
  accent: "#1565c0",
  success: "#2e7d32",
  warning: "#f57c00",
  notice: "#5d4037",
  noticeBg: "#fef5e7",
  lightBg: "#f7fafd",
  cardBg: "#ffffff",
  borderLight: "#e8ecf1",
};

const s = StyleSheet.create({
  page: {
    padding: 40,
    paddingBottom: 60,
    fontSize: 10,
    color: C.ink,
    fontFamily: "Helvetica",
    lineHeight: 1.5,
    backgroundColor: "#fafbfc",
  },
  headerSection: {
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: C.primary,
  },
  brand: { fontSize: 8, color: C.primary, fontFamily: "Helvetica-Bold", letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 4, color: C.ink, lineHeight: 1.3 },
  sub: { fontSize: 9, color: C.muted, marginBottom: 0, lineHeight: 1.4 },
  h2: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginTop: 16,
    marginBottom: 8,
    color: C.primary,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  h3: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 6, color: C.ink },
  notice: {
    backgroundColor: C.noticeBg,
    color: C.notice,
    padding: 8,
    marginBottom: 10,
    borderRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: C.warning,
    fontSize: 9,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderLight,
    paddingVertical: 5,
  },
  rowLabel: { width: "30%", color: C.muted, fontSize: 9, fontFamily: "Helvetica-Bold" },
  rowValue: { width: "70%", fontFamily: "Helvetica-Bold", color: C.ink, fontSize: 10 },
  card: {
    borderWidth: 0.5,
    borderColor: C.line,
    borderRadius: 4,
    padding: 10,
    marginBottom: 10,
    backgroundColor: C.cardBg,
  },
  cardStrong: { borderLeftWidth: 4, borderLeftColor: C.primary },
  cardSoft: { backgroundColor: C.lightBg },
  cardTitle: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 6, color: C.ink },
  muted: { color: C.muted, fontSize: 9 },
  range: { flexDirection: "row", marginVertical: 6, gap: 8 },
  rangeCell: { flex: 1, paddingRight: 6 },
  rangeCellLabel: { color: C.muted, fontSize: 8, marginBottom: 2 },
  rangeCellValue: { fontFamily: "Helvetica-Bold", color: C.primary, fontSize: 11 },
  strong: { fontFamily: "Helvetica-Bold", color: C.ink },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  photo: { width: "30%", borderRadius: 4, overflow: "hidden" },
  photoImg: { width: "100%", height: 90, objectFit: "cover" },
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
    borderTopColor: C.borderLight,
    paddingTopAdjustmentAdjustment: 6,
  },
  bullet: { marginBottom: 4, marginLeft: 4 },
  divider: { height: 0.5, backgroundColor: C.borderLight, marginVertical: 6 },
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
        ? <Text style={{ marginTop: 2 }}>Nilai final tervalidasi: <Text style={{ ...s.strong, color: C.success, fontSize: 11 }}>{formatRupiah(f.final)}</Text></Text>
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
          <Text style={s.brand}>ASHLEDGER</Text>
          <Text style={s.title}>Laporan Penilaian Dampak Kebakaran</Text>
          <Text style={s.sub}>{m.judul}</Text>
          <Text style={s.sub}>Dicetak {m.dibuatPada}</Text>
        </View>

        {m.dataContoh ? <Text style={s.notice}>⚠ DATA CONTOH. Kejadian ini adalah data rekaan untuk demonstrasi dan bukan catatan kejadian sesungguhnya.</Text> : null}

        <Text style={s.h2}>Ringkasan Kejadian</Text>
        <View style={{ ...s.card, ...s.cardSoft, marginBottom: 12 }}>
          {m.ringkasan.map((r) => <Row key={r.label} label={r.label} value={r.nilai} />)}
        </View>

        <Text style={s.h2}>Perkiraan Kerugian Materiil</Text>
        <Text style={{ ...s.muted, marginBottom: 8 }}>
          Bangunan dan isi dihitung terpisah dengan subtotal masing-masing. Hasil ditampilkan sebagai rentang
          menurut data referensi <Text style={s.strong}>”{cleanVersionLabel(m.referensi.label)}”</Text>.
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
                          Nilai final: <Text style={{ ...s.strong, color: C.success, fontSize: 11 }}>{c.final.nilai}</Text>
                        </Text>
                        <Text style={{ ...s.muted, fontSize: 9 }}>Ditetapkan {c.final.oleh}, {c.final.tanggal}</Text>
                        {c.final.alasanRevisi ? <Text style={{ ...s.muted, fontSize: 9, marginTop: 1 }}>Alasan revisi: {c.final.alasanRevisi}</Text> : null}
                      </>
                    ) : <Text style={[s.muted, { marginTop: 3 }]}>Nilai final belum ditetapkan.</Text>}
                  </>
                ) : (
                  <Text style={{ color: C.warning }}>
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
        {m.catatan.length > 0 ? (
          <View style={{ marginTop: 8 }}>
            <Text style={{ ...s.strong, marginBottom: 4 }}>Catatan & Diskusi</Text>
            {m.catatan.map((c, i) => (
              <View key={i} style={{ marginBottom: 4, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: C.borderLight }}>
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
                  <View style={{ borderRadius: 4, overflow: "hidden", borderWidth: 0.5, borderColor: C.borderLight }}>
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
