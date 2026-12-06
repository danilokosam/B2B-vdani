import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { PrintableDeliveryNote } from "./printable";

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica", color: "#111" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
  supplier: { maxWidth: "55%" },
  logo: { maxHeight: 48, maxWidth: 140, marginBottom: 6, objectFit: "contain" },
  bold: { fontFamily: "Helvetica-Bold" },
  titleBox: { alignItems: "flex-end" },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold" },
  notice: { marginTop: 2, fontSize: 8, color: "#555" },
  meta: { marginTop: 6 },
  metaRow: { flexDirection: "row", justifyContent: "flex-end" },
  metaLabel: { color: "#555", marginRight: 4 },
  parties: { flexDirection: "row", gap: 12, marginBottom: 14 },
  party: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 3, padding: 6 },
  partyTitle: { fontSize: 8, color: "#555", marginBottom: 2 },
  table: { borderTopWidth: 1, borderColor: "#999" },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#ccc", paddingVertical: 3 },
  headRow: { backgroundColor: "#eee", borderBottomWidth: 1, borderColor: "#999" },
  cell: { paddingHorizontal: 3 },
  pricesNote: { marginTop: 4, fontSize: 8, color: "#555" },
  block: { marginTop: 12 },
  small: { fontSize: 8, color: "#555" },
  signature: { marginTop: 24, width: "45%", height: 60, borderWidth: 1, borderColor: "#999", padding: 6 },
  voided: {
    position: "absolute",
    top: 300,
    left: 60,
    fontSize: 80,
    color: "#c00",
    opacity: 0.25,
    transform: "rotate(-30deg)",
    fontFamily: "Helvetica-Bold",
  },
  voidedDetail: { marginBottom: 8, padding: 6, borderWidth: 1, borderColor: "#c00", color: "#c00" },
});

/** Column widths: reference, product, requested, delivered, weight, [price, VAT]. */
const WIDTHS = ["11%", "35%", "12%", "12%", "11%", "11%", "8%"];
const RIGHT_ALIGNED = new Set([2, 3, 4, 5, 6]);

function Row({ cells, head = false }: { readonly cells: readonly string[]; readonly head?: boolean }) {
  return (
    <View style={head ? [styles.row, styles.headRow] : styles.row} wrap={false}>
      {cells.map((cell, index) => (
        <Text
          // Columns are fixed per document, so the index is a stable key.
          key={index}
          style={[styles.cell, { width: WIDTHS[index] ?? "10%", textAlign: RIGHT_ALIGNED.has(index) ? "right" : "left" }, head ? styles.bold : {}]}
        >
          {cell}
        </Text>
      ))}
    </View>
  );
}

export function DeliveryNotePdf({ note, logo }: { readonly note: PrintableDeliveryNote; readonly logo: { data: Buffer; format: "png" | "jpg" } | null }) {
  return (
    <Document title={note.number} language="es">
      <Page size="A4" style={styles.page}>
        {note.voided ? (
          <Text style={styles.voided} fixed>
            {note.voided.label}
          </Text>
        ) : null}
        <View style={styles.header}>
          <View style={styles.supplier}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt attribute */}
            {logo ? <Image style={styles.logo} src={logo} /> : null}
            {note.supplier.map((line, index) => (
              <Text key={index} style={index === 0 ? styles.bold : {}}>
                {line}
              </Text>
            ))}
          </View>
          <View style={styles.titleBox}>
            <Text style={styles.title}>{note.title}</Text>
            <Text style={styles.bold}>{note.number}</Text>
            <Text style={styles.notice}>{note.notice}</Text>
            <View style={styles.meta}>
              {note.meta.map(([label, value]) => (
                <View key={label} style={styles.metaRow}>
                  <Text style={styles.metaLabel}>{label}:</Text>
                  <Text>{value}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {note.voided ? <Text style={styles.voidedDetail}>{note.voided.detail}</Text> : null}

        <View style={styles.parties}>
          <View style={styles.party}>
            <Text style={styles.partyTitle}>Cliente</Text>
            {note.customer.map((line, index) => (
              <Text key={index} style={index === 0 ? styles.bold : {}}>
                {line}
              </Text>
            ))}
          </View>
          <View style={styles.party}>
            <Text style={styles.partyTitle}>Dirección de entrega</Text>
            {note.delivery.map((line, index) => (
              <Text key={index}>{line}</Text>
            ))}
          </View>
        </View>

        <View style={styles.table}>
          <Row cells={note.columns} head />
          {note.rows.map((cells, index) => (
            <Row key={index} cells={cells} />
          ))}
        </View>
        {note.pricesNote ? <Text style={styles.pricesNote}>{note.pricesNote}</Text> : null}

        {note.observations ? (
          <View style={styles.block}>
            <Text style={styles.bold}>Observaciones</Text>
            <Text>{note.observations}</Text>
          </View>
        ) : null}

        <View style={styles.signature} wrap={false}>
          <Text style={styles.small}>{note.signature}</Text>
        </View>

        {note.legalText || note.mercantileRegistry ? (
          <View style={styles.block}>
            {note.legalText ? <Text style={styles.small}>{note.legalText}</Text> : null}
            {note.mercantileRegistry ? <Text style={styles.small}>{note.mercantileRegistry}</Text> : null}
          </View>
        ) : null}
      </Page>
    </Document>
  );
}
