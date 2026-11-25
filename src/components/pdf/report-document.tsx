import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatRupiah } from "@/lib/money";
import type { ReportModel } from "@/lib/pdf/report-model";

const C = { ink: "#1f2933", muted: "#52606d", line: "#d9d6cf", primary: "#2b5876", notice: "#6b4700", noticeBg: "#fbf1dc" };

const s = StyleSheet.create({
  page: { padding: 36, paddingBottom: 54, fontSize: 10, color: C.ink, fontFamily: "Helvetica", lineHeight: 1.4 },
  brand: { fontSize: 9, color: C.primary, marginBottom: 2 },
  title: { fontSize: 17, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  sub: { fontSize: 9, color: C.muted, marginBottom: 10 },
  h2: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 5, color: C.primary },
  notice: { backgroundColor: C.noticeBg, color: C.notice, padding: 6, marginBottom: 8, borderRadius: 3 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: C.line, paddingVertical: 3 },
  rowLabel: { width: "32%", color: C.muted },
  rowValue: { width: "68%" },
  card: { borderWidth: 0.5, borderColor: C.line, borderRadius: 3, padding: 8, marginBottom: 8 },
  cardTitle: { fontFamily: "Helvetica-Bold", fontSize: 11, marginBottom: 3 },
  muted: { color: C.muted },
  range: { flexDirection: "row", marginVertical: 4 },
  rangeCell: { width: "33%" },
  strong: { fontFamily: "Helvetica-Bold" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap" },
  photo: { width: "31%", marginRight: "2%", marginBottom: 8 },
  photoImg: { width: "100%", height: 100, objectFit: "cover", borderRadius: 2 },
  footer: { position: "absolute", bottom: 22, left: 36, right: 36, fontSize: 8, color: C.muted, flexDirection: "row", justifyContent: "space-between" },
  bullet: { marginBottom: 2 },
});

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={s.row} wrap={false}>
    <Text style={s.rowLabel}>{label}</Text>
    <Text style={s.rowValue}>{value}</Text>
  </View>
);

/** Per-incident report (call as a function: react-pdf needs the Document element itself, not a wrapper component): summary, breakdown, photos, range, basis, validator and a short methodology. */
export function ReportDocument({ m }: { m: ReportModel }) {
  return (
    <Document title={`Laporan penilaian dampak - ${m.judul}`} author="Ashledger" subject="Penilaian dampak kebakaran">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>Ashledger · Assessing loss with accuracy and care</Text>
        <Text style={s.title}>Laporan penilaian dampak kebakaran</Text>
        <Text style={s.sub}>{m.judul} · dicetak {m.dibuatPada}</Text>

        {m.dataContoh ? <Text style={s.notice}>DATA CONTOH. Kejadian ini adalah data rekaan untuk demonstrasi dan bukan catatan kejadian sesungguhnya.</Text> : null}

        <Text style={s.h2}>Ringkasan kejadian</Text>
        {m.ringkasan.map((r) => <Row key={r.label} label={r.label} value={r.nilai} />)}

        <Text style={s.h2}>Perkiraan kerugian materiil</Text>
        <View style={s.card}>
          {m.total ? (
            <>
              <View style={s.range}>
                <View style={s.rangeCell}><Text style={s.muted}>Minimum</Text><Text>{formatRupiah(m.total.min)}</Text></View>
                <View style={s.rangeCell}><Text style={s.muted}>Nilai tengah</Text><Text style={s.strong}>{formatRupiah(m.total.tengah)}</Text></View>
                <View style={s.rangeCell}><Text style={s.muted}>Maksimum</Text><Text>{formatRupiah(m.total.max)}</Text></View>
              </View>
              <Text style={s.muted}>Hasil berupa rentang menurut data referensi “{m.referensi.label}”.</Text>
            </>
          ) : <Text style={s.muted}>Belum ada komponen yang dapat dihitung.</Text>}
          {m.totalFinal ? <Text style={{ marginTop: 5 }}>Total nilai final tervalidasi: <Text style={s.strong}>{m.totalFinal}</Text></Text> : <Text style={[s.muted, { marginTop: 5 }]}>Nilai final belum ditetapkan seluruhnya.</Text>}
          {m.tidakDitaksir.length > 0 ? (
            <View style={{ marginTop: 5 }}>
              <Text style={s.strong}>Tidak ditaksir (keputusan tercatat)</Text>
              {m.tidakDitaksir.map((t) => <Text key={t.judul} style={s.bullet}>- {t.judul}: {t.alasan}</Text>)}
            </View>
          ) : null}
        </View>

        <Text style={s.h2}>Rincian per komponen</Text>
        {m.komponen.map((c, i) => (
          <View key={i} style={s.card} wrap={false}>
            <Text style={s.cardTitle}>{c.judul}</Text>
            {c.ditaksir ? (
              <>
                <Text style={s.muted}>Basis: {c.basis ?? "belum dipilih"} · {c.verifikasi}</Text>
                {c.rentang ? (
                  <View style={s.range}>
                    <View style={s.rangeCell}><Text style={s.muted}>Minimum</Text><Text>{formatRupiah(c.rentang.min)}</Text></View>
                    <View style={s.rangeCell}><Text style={s.muted}>Nilai tengah</Text><Text style={s.strong}>{formatRupiah(c.rentang.tengah)}</Text></View>
                    <View style={s.rangeCell}><Text style={s.muted}>Maksimum</Text><Text>{formatRupiah(c.rentang.max)}</Text></View>
                  </View>
                ) : null}
                {c.rincian.map((l, j) => (
                  <View key={j} style={{ marginBottom: 2 }}>
                    <Text>{l.label}: <Text style={s.muted}>{l.rumus}</Text></Text>
                    <Text style={s.muted}>= {l.nilai}</Text>
                  </View>
                ))}
                {c.pembanding ? <Text style={s.muted}>Pembanding - {c.pembanding}</Text> : null}
                {c.final ? (
                  <Text style={{ marginTop: 3 }}>
                    Nilai final <Text style={s.strong}>{c.final.nilai}</Text> · ditetapkan {c.final.oleh}, {c.final.tanggal}
                    {c.final.alasanRevisi ? ` · alasan revisi: ${c.final.alasanRevisi}` : ""}
                  </Text>
                ) : <Text style={[s.muted, { marginTop: 3 }]}>Nilai final belum ditetapkan.</Text>}
              </>
            ) : <Text>Tidak ditaksir. Alasan: {c.alasanTidakDitaksir}</Text>}
          </View>
        ))}

        <Text style={s.h2}>Validasi</Text>
        {m.validasi ? (
          <View style={s.card}>
            <Row label="Status" value={m.validasi.status} />
            <Row label="Validator" value={m.validasi.validator} />
            <Row label="Tanggal validasi" value={m.validasi.tanggal} />
          </View>
        ) : <Text style={s.muted}>Belum divalidasi.</Text>}
        {m.catatan.length > 0 ? (
          <View style={{ marginTop: 4 }}>
            <Text style={s.strong}>Catatan</Text>
            {m.catatan.map((c, i) => <Text key={i} style={s.bullet}>- {c.oleh} ({c.waktu}): {c.isi}</Text>)}
          </View>
        ) : null}

        {m.foto.length > 0 ? (
          <>
            <Text style={s.h2} break>Foto bukti</Text>
            <View style={s.photoGrid}>
              {m.foto.map((f, i) => (
                <View key={i} style={s.photo} wrap={false}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf's Image has no alt prop */}
                  <Image src={f.dataUrl} style={s.photoImg} />
                  <Text style={[s.muted, { fontSize: 8 }]}>{f.keterangan || "Tanpa keterangan"}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={s.h2}>Metodologi singkat</Text>
        {m.metodologi.map((t, i) => <Text key={i} style={s.bullet}>- {t}</Text>)}
        <Text style={[s.notice, { marginTop: 6 }]}>
          Data referensi: {m.referensi.label} · status {m.referensi.status}. {m.referensi.sumber}
        </Text>

        <View style={s.footer} fixed>
          <Text>Ashledger · {m.judul}</Text>
          <Text render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
