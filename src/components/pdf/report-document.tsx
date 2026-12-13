import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { cleanVersionLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { pecahBaris, type ReportFigures, type ReportModel } from "@/lib/pdf/report-model";
import { LOGO_ASHLEDGER, LOGO_DAMKAR, LOGO_PEMKOT_SURABAYA } from "./logos";

/**
 * Layout follows the conventions of an official Indonesian government report: a letterhead with the city emblem,
 * a centred title, lettered sections, ruled tables, signature blocks and page numbers. Only the built-in PDF fonts are
 * used, so every character must exist in WinAnsi: no symbols such as warning signs or arrows.
 */

const C = {
  ink: "#111111",
  text: "#222222",
  muted: "#555555",
  bar: "#111111",
  line: "#777777",
  soft: "#ececec",
  paper: "#f5f5f5",
  white: "#ffffff",
};

const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 62, paddingHorizontal: 40, fontSize: 9.5, color: C.text, fontFamily: "Helvetica" },

  // Letterhead
  kop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kopLogoLeft: { width: 58, height: 74, objectFit: "contain" },
  kopLogoRight: { width: 62, height: 64, objectFit: "contain" },
  watermark: { position: "absolute", top: 270, left: 148, width: 300, height: 300, opacity: 0.07 },
  kopText: { flex: 1, alignItems: "center", paddingHorizontal: 10 },
  kopLine1: { fontFamily: "Helvetica-Bold", fontSize: 11, letterSpacing: 0.6, color: C.ink },
  kopLine2: { fontFamily: "Helvetica-Bold", fontSize: 13, letterSpacing: 0.3, color: C.ink, textAlign: "center", marginTop: 1 },
  kopLine3: { fontSize: 8.5, color: C.muted, marginTop: 3, textAlign: "center" },
  ruleThick: { borderBottomWidth: 2.2, borderBottomColor: C.ink, marginTop: 8 },
  ruleThin: { borderBottomWidth: 0.6, borderBottomColor: C.ink, marginTop: 2, marginBottom: 14 },

  // Title block
  titleWrap: { alignItems: "center", marginBottom: 12 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 12.5, letterSpacing: 0.4, color: C.ink, textAlign: "center", textDecoration: "underline" },
  titleSub: { fontSize: 9.5, color: C.text, marginTop: 4, textAlign: "center" },
  titleNo: { fontFamily: "Helvetica-Bold", fontSize: 9.5, color: C.ink, marginTop: 2, textAlign: "center" },

  banner: { borderWidth: 0.8, borderColor: C.ink, backgroundColor: C.paper, paddingVertical: 5, paddingHorizontal: 8, marginBottom: 10, fontSize: 8.5, textAlign: "center", color: C.ink },

  // Sections
  h1: { flexDirection: "row", marginTop: 14, marginBottom: 6, borderBottomWidth: 0.8, borderBottomColor: C.bar, paddingBottom: 3 },
  h1Letter: { width: 20, fontFamily: "Helvetica-Bold", fontSize: 10.5, color: C.bar },
  h1Text: { flex: 1, fontFamily: "Helvetica-Bold", fontSize: 10.5, color: C.bar, letterSpacing: 0.2 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 9.5, color: C.ink, marginTop: 8, marginBottom: 4 },
  para: { marginBottom: 5 },
  muted: { color: C.muted, fontSize: 8.5 },
  strong: { fontFamily: "Helvetica-Bold", color: C.ink },

  // Tables
  table: { borderTopWidth: 0.6, borderLeftWidth: 0.6, borderColor: C.line, marginBottom: 8 },
  tr: { flexDirection: "row" },
  th: { backgroundColor: C.bar, color: C.white, fontFamily: "Helvetica-Bold", fontSize: 8.5, paddingVertical: 4, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line },
  tdLabel: { width: "30%", backgroundColor: C.soft, fontFamily: "Helvetica-Bold", fontSize: 8.8, color: C.ink, paddingVertical: 4, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line },
  tdValue: { width: "70%", paddingVertical: 4, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line },
  tdCell: { flex: 1, paddingVertical: 5, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line, textAlign: "right" },
  compTitle: { backgroundColor: C.soft, fontFamily: "Helvetica-Bold", fontSize: 9.5, color: C.ink, paddingVertical: 4, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line },
  totalBar: { backgroundColor: C.bar, color: C.white, fontFamily: "Helvetica-Bold", fontSize: 9.5, paddingVertical: 5, paddingHorizontal: 6, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line },
  formula: { fontSize: 8.5, color: C.text, paddingHorizontal: 6, paddingVertical: 3, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: C.line, flex: 1 },

  bullet: { marginBottom: 4, paddingLeft: 10 },
  note: { borderLeftWidth: 2.5, borderLeftColor: C.bar, backgroundColor: C.paper, paddingVertical: 5, paddingHorizontal: 8, marginTop: 6, fontSize: 8.5, color: C.text },

  // Photos
  photoGrid: { flexDirection: "row", flexWrap: "wrap" },
  photo: { width: "33.33%", paddingRight: 8, marginBottom: 8 },
  photoImg: { width: "100%", height: 100, objectFit: "cover", borderWidth: 0.6, borderColor: C.line },
  photoCaption: { fontSize: 8, color: C.muted, marginTop: 2 },

  // QR
  qrRow: { flexDirection: "row", borderWidth: 0.6, borderColor: C.line, padding: 8 },
  qrBox: { width: 84, height: 84, borderWidth: 0.6, borderColor: C.line, padding: 3, marginRight: 10 },
  qrImage: { width: "100%", height: "100%" },
  qrLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: C.muted, marginBottom: 2 },
  qrValue: { fontSize: 10.5, fontFamily: "Helvetica-Bold", color: C.ink },

  // Signatures
  signWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  signCol: { width: "44%", alignItems: "center" },
  signRole: { fontSize: 9.5, marginBottom: 32, textAlign: "center" },
  signName: { fontFamily: "Helvetica-Bold", fontSize: 9.5, color: C.ink, borderBottomWidth: 0.7, borderBottomColor: C.ink, paddingHorizontal: 8, textAlign: "center" },
  signMeta: { fontSize: 8.5, color: C.muted, marginTop: 2, textAlign: "center" },

  footer: { position: "absolute", bottom: 22, left: 40, right: 40, borderTopWidth: 0.6, borderTopColor: C.line, paddingTop: 5, flexDirection: "row", justifyContent: "space-between", fontSize: 7.8, color: C.muted },
});

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={s.tr} wrap={false}>
    <Text style={s.tdLabel}>{label}</Text>
    <Text style={s.tdValue}>{value}</Text>
  </View>
);

const Section = ({ letter, title }: { letter: string; title: string }) => (
  <View style={s.h1} minPresenceAhead={70}>
    <Text style={s.h1Letter}>{letter}.</Text>
    <Text style={s.h1Text}>{title}</Text>
  </View>
);

/** Minimum / middle / maximum as a three-column table. */
const RangeTable = ({ range }: { range: { min: number; tengah: number; max: number } }) => (
  <>
    <View style={s.tr}>
      <Text style={[s.th, { flex: 1, textAlign: "right" }]}>Minimum</Text>
      <Text style={[s.th, { flex: 1, textAlign: "right" }]}>Nilai tengah</Text>
      <Text style={[s.th, { flex: 1, textAlign: "right" }]}>Maksimum</Text>
    </View>
    <View style={s.tr}>
      <Text style={s.tdCell}>{formatRupiah(range.min)}</Text>
      <Text style={[s.tdCell, s.strong]}>{formatRupiah(range.tengah)}</Text>
      <Text style={s.tdCell}>{formatRupiah(range.max)}</Text>
    </View>
  </>
);

/** Loss range, value before the incident and asset saved for a group or for the whole incident. */
const Figures = ({ title, f, strong = false }: { title: string; f: ReportFigures; strong?: boolean }) => (
  <View style={s.table} wrap={false}>
    <Text style={strong ? s.totalBar : s.compTitle}>{title}</Text>
    <RangeTable range={f.kerugian} />
    <Row label="Nilai sebelum kejadian" value={formatRupiah(f.sebelum)} />
    <Row label="Aset diselamatkan" value={`${formatRupiah(f.selamat.tengah)} (rentang ${formatRupiah(f.selamat.min)} sampai ${formatRupiah(f.selamat.max)})`} />
    <Row label="Nilai final tervalidasi" value={f.final !== null ? formatRupiah(f.final) : "Belum ditetapkan seluruhnya"} />
  </View>
);

/** Per-incident report (call as a function: react-pdf needs the Document element itself, not a wrapper component). */
export function ReportDocument({ m }: { m: ReportModel }) {
  let n = 0;
  const next = () => String.fromCharCode(65 + n++);
  const penilai = m.ringkasan.find((r) => r.label === "Penilai")?.nilai ?? "";
  const rujukanNomor = m.verifikasi?.nomor ?? null;

  return (
    <Document title={`Laporan penilaian dampak - ${m.judul}`} author="Ashledger" subject="Penilaian dampak kebakaran">
      <Page size="A4" style={s.page}>
        {/* Ashledger mark as a faint watermark on every page */}
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
        <Image src={LOGO_ASHLEDGER} style={s.watermark} fixed />
        <View style={s.footer} fixed>
          <Text>{rujukanNomor ? `${rujukanNomor} · ` : ""}{m.judul} · Ashledger</Text>
          <Text render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
        </View>

        {/* Letterhead */}
        <View style={s.kop}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
          <Image src={LOGO_PEMKOT_SURABAYA} style={s.kopLogoLeft} />
          <View style={s.kopText}>
            <Text style={s.kopLine1}>PEMERINTAH KOTA SURABAYA</Text>
            <Text style={s.kopLine2}>DINAS PEMADAM KEBAKARAN DAN PENYELAMATAN</Text>
            <Text style={s.kopLine3}>Penilaian Kerugian Materiil Akibat Kebakaran</Text>
          </View>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
          <Image src={LOGO_DAMKAR} style={s.kopLogoRight} />
        </View>
        <View style={s.ruleThick} />
        <View style={s.ruleThin} />

        {/* Title */}
        <View style={s.titleWrap}>
          <Text style={s.title}>LAPORAN PENILAIAN KERUGIAN MATERIIL AKIBAT KEBAKARAN</Text>
          <Text style={s.titleSub}>{m.judul}</Text>
          {rujukanNomor ? <Text style={s.titleNo}>Nomor Berkas: {rujukanNomor}</Text> : null}
          <Text style={[s.titleSub, { color: C.muted, fontSize: 8.5 }]}>Dicetak {m.dibuatPada} melalui Ashledger</Text>
        </View>

        {m.dataContoh ? <Text style={s.banner}>DATA CONTOH. Kejadian ini adalah data rekaan untuk demonstrasi dan bukan catatan kejadian sesungguhnya.</Text> : null}
        {!m.validasi ? <Text style={s.banner}>Dokumen kerja. Nilai di dalamnya belum divalidasi dan belum dapat dipakai sebagai nilai final.</Text> : null}

        <Section letter={next()} title="DATA KEJADIAN" />
        <View style={s.table}>
          {m.ringkasan.map((r) => <Row key={r.label} label={r.label} value={r.nilai} />)}
        </View>

        <Section letter={next()} title="PERKIRAAN KERUGIAN MATERIIL" />
        <Text style={[s.para, s.muted]}>
          Bangunan dan isi dihitung terpisah dengan subtotal masing-masing. Hasil ditampilkan sebagai rentang menurut data referensi{" "}
          <Text style={s.strong}>{String.fromCharCode(0x201c)}{cleanVersionLabel(m.referensi.label)}{String.fromCharCode(0x201d)}</Text>.
        </Text>

        {m.kelompok.length === 0 ? <Text style={s.muted}>Belum ada komponen yang dapat dihitung.</Text> : null}
        {m.kelompok.map((g, gi) => (
          <View key={g.label}>
            <Text style={s.h2} minPresenceAhead={90}>{`${gi + 1}. ${g.label}`}</Text>
            {g.komponen.map((c, i) => (
              <View key={i} style={s.table}>
                <Text style={s.compTitle} minPresenceAhead={60}>{c.judul}</Text>
                {c.ditaksir ? (
                  <>
                    <Row label="Basis penilaian" value={`${c.basis ?? "Belum dipilih"} · ${c.verifikasi ?? ""}`} />
                    {c.pembanding ? <Row label="Pembanding" value={c.pembanding} /> : null}
                    {c.rentang ? <RangeTable range={c.rentang} /> : null}
                    {c.rincian.length > 0 ? (
                      <>
                        <Text style={[s.tdLabel, { width: "100%" }]}>Perhitungan</Text>
                        {c.rincian.map((l, j) => (
                          <View key={j} style={s.tr} wrap={false}>
                            <Text style={s.formula}>{`${l.label}: ${l.rumus}\n= ${l.nilai}`}</Text>
                          </View>
                        ))}
                      </>
                    ) : null}
                    {c.sebelum ? <Row label="Nilai sebelum kejadian" value={`${c.sebelum} (${c.sebelumManual ? "diisi manual" : "dihitung otomatis"})`} /> : null}
                    {c.sebelum && c.selamat ? (
                      <Row label="Aset diselamatkan" value={`${formatRupiah(c.selamat.tengah)} (rentang ${formatRupiah(c.selamat.min)} sampai ${formatRupiah(c.selamat.max)})`} />
                    ) : null}
                    {c.final ? (
                      <>
                        <Row label="Nilai final" value={c.final.nilai} />
                        <Row label="Ditetapkan" value={`${c.final.oleh}, ${c.final.tanggal}`} />
                        {c.final.alasanRevisi ? <Row label="Alasan revisi" value={c.final.alasanRevisi} /> : null}
                      </>
                    ) : <Row label="Nilai final" value="Belum ditetapkan" />}
                  </>
                ) : (
                  <>
                    <Row label="Keputusan" value="Tidak ditaksir" />
                    <Row label="Alasan" value={c.alasanTidakDitaksir ?? ""} />
                  </>
                )}
              </View>
            ))}
            {g.jumlahDitaksir > 0 ? <Figures title={`Subtotal ${g.label}`} f={g} /> : null}
          </View>
        ))}

        {m.total ? (
          <>
            <Section letter={next()} title="REKAPITULASI KERUGIAN MATERIIL" />
            <Figures title="Total Kerugian Materiil" f={m.total} strong />
            <Text style={[s.muted, { marginBottom: 6 }]}>
              Total menjumlahkan semua kelompok di atas. Aset diselamatkan = nilai sebelum kejadian dikurangi kerugian. Kerugian tidak langsung tidak termasuk dalam estimasi ini.
            </Text>
          </>
        ) : null}

        {m.tidakDitaksir.length > 0 ? (
          <>
            <Section letter={next()} title="KOMPONEN YANG TIDAK DITAKSIR (KEPUTUSAN TERCATAT)" />
            <View style={s.table}>
              {m.tidakDitaksir.map((t) => <Row key={t.judul} label={t.judul} value={t.alasan} />)}
            </View>
          </>
        ) : null}

        {m.catatanTidakLangsung !== "" ? (
          <>
            <Section letter={next()} title="KERUGIAN TIDAK LANGSUNG (DICATAT, TIDAK DIHITUNG)" />
            <Text style={s.para}>{m.catatanTidakLangsung}</Text>
            <Text style={s.muted}>Catatan ini tidak disertakan dalam angka kerugian materiil di atas.</Text>
          </>
        ) : null}

        <Section letter={next()} title="VALIDASI" />
        {m.validasi ? (
          <View style={s.table}>
            <Row label="Status" value={m.validasi.status} />
            <Row label="Validator" value={m.validasi.validator} />
            <Row label="Tanggal validasi" value={m.validasi.tanggal} />
          </View>
        ) : <Text style={s.para}>Belum divalidasi.</Text>}

        {m.verifikasi ? (
          <>
            <Section letter={next()} title="VERIFIKASI KEASLIAN" />
            <View style={s.qrRow} wrap={false}>
              <View style={s.qrBox}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
                <Image src={m.verifikasi.qrDataUrl} style={s.qrImage} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.qrLabel}>Nomor Berkas</Text>
                <Text style={s.qrValue}>{m.verifikasi.nomor}</Text>
                <Text style={[s.muted, { marginTop: 5 }]}>Pindai kode QR atau buka alamat di bawah untuk memeriksa keaslian dan status berkas ini.</Text>
                {pecahBaris(m.verifikasi.url, 52).map((baris, i) => (
                  <Text key={i} style={{ fontFamily: "Courier", fontSize: 7.2, color: C.text }}>{baris}</Text>
                ))}
                <Text style={[s.muted, { marginTop: 5 }]}>Bila data kejadian berubah setelah berkas diterbitkan, halaman verifikasi akan menampilkan status berubah atau dibatalkan.</Text>
              </View>
            </View>
          </>
        ) : null}

        {m.catatan.length > 0 ? (
          <>
            <Section letter={next()} title="CATATAN DAN DISKUSI" />
            {m.catatan.map((c, i) => (
              <View key={i} style={{ marginBottom: 4, paddingLeft: 8, borderLeftWidth: 1.5, borderLeftColor: C.line }} wrap={false}>
                <Text style={{ fontSize: 8.8 }}><Text style={s.strong}>{c.oleh}</Text> · <Text style={s.muted}>{c.waktu}</Text></Text>
                <Text style={{ fontSize: 9, marginTop: 1 }}>{c.isi}</Text>
              </View>
            ))}
          </>
        ) : null}

        {m.foto.length > 0 ? (
          <>
            <Section letter={next()} title="DOKUMENTASI FOTO" />
            <View style={s.photoGrid}>
              {m.foto.map((f, i) => (
                <View key={i} style={s.photo} wrap={false}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
                  <Image src={f.dataUrl} style={s.photoImg} />
                  <Text style={s.photoCaption}>{`Foto ${i + 1}. ${f.keterangan || "Tanpa keterangan"}`}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Section letter={next()} title="DASAR PENILAIAN" />
        {m.metodologi.map((t, i) => <Text key={i} style={s.bullet}>{`${i + 1}. ${t}`}</Text>)}
        <Text style={s.note}>
          Data referensi: {cleanVersionLabel(m.referensi.label)} · status {m.referensi.status}. {m.referensi.sumber}
        </Text>

        {/* Signatures: names come from the record. No signature or stamp is generated. */}
        <View style={s.signWrap} wrap={false}>
          <View style={s.signCol}>
            <Text style={s.signRole}>{" "}{"\n"}Penilai,</Text>
            <Text style={s.signName}>{penilai || "(belum tercatat)"}</Text>
            <Text style={s.signMeta}>Petugas Investigasi</Text>
          </View>
          <View style={s.signCol}>
            <Text style={s.signRole}>{m.validasi ? `Surabaya, ${m.validasi.tanggal}` : "Surabaya,"}{"\n"}Validator,</Text>
            <Text style={s.signName}>{m.validasi?.validator ?? "(belum divalidasi)"}</Text>
            <Text style={s.signMeta}>{m.validasi ? m.validasi.status : "Menunggu validasi"}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
