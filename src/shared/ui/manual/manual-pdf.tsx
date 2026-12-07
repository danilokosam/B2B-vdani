import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { manualImages, type Manual, type ManualBlock } from "../lib/manual";

const INK = "#1f2937";
const MUTED = "#6b7280";
const ACCENT = "#4338ca";
const LINE = "#e5e7eb";

const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 48, fontSize: 10.5, lineHeight: 1.45, fontFamily: "Helvetica", color: INK },
  coverKicker: { fontSize: 11, color: ACCENT, fontFamily: "Helvetica-Bold", marginBottom: 8, marginTop: 120 },
  coverTitle: { fontSize: 30, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginBottom: 12 },
  coverSummary: { fontSize: 13, color: MUTED, marginBottom: 40 },
  tocTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  tocItem: { flexDirection: "row", paddingVertical: 4, borderBottom: `1 solid ${LINE}` },
  tocNumber: { width: 24, color: ACCENT, fontFamily: "Helvetica-Bold" },
  sectionTitle: { fontSize: 16, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 10, paddingBottom: 6, borderBottom: `2 solid ${ACCENT}` },
  section: { marginBottom: 18 },
  paragraph: { marginBottom: 8 },
  row: { flexDirection: "row", marginBottom: 5 },
  stepCircle: { width: 16, height: 16, borderRadius: 8, backgroundColor: ACCENT, alignItems: "center", justifyContent: "center", marginRight: 8, marginTop: 0.5 },
  stepNumber: { color: "#ffffff", fontSize: 8.5, lineHeight: 1, fontFamily: "Helvetica-Bold" },
  bullet: { width: 14, color: ACCENT },
  grow: { flex: 1 },
  term: { marginBottom: 6, paddingLeft: 8, borderLeft: `2 solid ${LINE}` },
  termName: { fontFamily: "Helvetica-Bold" },
  tip: { backgroundColor: "#eef2ff", borderLeft: `3 solid ${ACCENT}`, padding: 8, marginBottom: 10 },
  tipLabel: { fontFamily: "Helvetica-Bold", color: ACCENT },
  figure: { marginVertical: 8 },
  image: { border: `1 solid ${LINE}`, borderRadius: 4 },
  caption: { fontSize: 9, color: MUTED, marginTop: 4 },
  faqItem: { marginBottom: 12, paddingLeft: 8, borderLeft: `2 solid ${ACCENT}` },
  question: { fontFamily: "Helvetica-Bold", marginBottom: 3 },
  answer: { marginBottom: 5 },
  footer: { position: "absolute", top: 806, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: MUTED },
});

type LoadedImages = ReadonlyMap<string, Buffer>;

function Block({ block, images }: { readonly block: ManualBlock; readonly images: LoadedImages }) {
  switch (block.kind) {
    case "text":
      return <Text style={styles.paragraph}>{block.text}</Text>;
    case "steps":
      return (
        <View style={styles.paragraph}>
          {block.items.map((item, index) => (
            <View key={item} style={styles.row} wrap={false}>
              <View style={styles.stepCircle}>
                <Text style={styles.stepNumber}>{index + 1}</Text>
              </View>
              <Text style={styles.grow}>{item}</Text>
            </View>
          ))}
        </View>
      );
    case "list":
      return (
        <View style={styles.paragraph}>
          {block.items.map((item) => (
            <View key={item} style={styles.row} wrap={false}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.grow}>{item}</Text>
            </View>
          ))}
        </View>
      );
    case "terms":
      return (
        <View style={styles.paragraph}>
          {block.items.map((item) => (
            <View key={item.term} style={styles.term} wrap={false}>
              <Text>
                <Text style={styles.termName}>{item.term}. </Text>
                {item.text}
              </Text>
            </View>
          ))}
        </View>
      );
    case "image": {
      const data = images.get(block.src);
      if (!data) return null;
      // Full text width (A4 minus margins), keeping the screenshot's proportions.
      const width = 499;
      return (
        <View style={styles.figure} wrap={false}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt attribute; the caption below describes it */}
          <Image src={{ data, format: "png" }} style={[styles.image, { width, height: (width * block.height) / block.width }]} />
          <Text style={styles.caption}>{block.caption}</Text>
        </View>
      );
    }
    case "tip":
      return (
        <View style={styles.tip} wrap={false}>
          <Text>
            <Text style={styles.tipLabel}>Consejo. </Text>
            {block.text}
          </Text>
        </View>
      );
    case "faq":
      return (
        <View>
          {block.items.map((item) => (
            <View key={item.question} style={styles.faqItem} wrap={false}>
              <Text style={styles.question}>{item.question}</Text>
              <Text style={styles.answer}>{item.answer}</Text>
              {(item.points ?? []).map((point) => (
                <View key={point} style={styles.row}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.grow}>{point}</Text>
                </View>
              ))}
              {(item.steps ?? []).map((step, index) => (
                <View key={step} style={styles.row}>
                  <View style={styles.stepCircle}>
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                  </View>
                  <Text style={styles.grow}>{step}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

function ManualPdf({ manual, images }: { readonly manual: Manual; readonly images: LoadedImages }) {
  const footer = (
    <View style={styles.footer} fixed>
      <Text>Manual: {manual.title}</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
  return (
    <Document title={`Manual: ${manual.title}`} language="es">
      <Page size="A4" style={styles.page}>
        <Text style={styles.coverKicker}>MANUAL DE USO</Text>
        <Text style={styles.coverTitle}>{manual.title}</Text>
        <Text style={styles.coverSummary}>{manual.summary}</Text>
        <Text style={styles.tocTitle}>Contenido</Text>
        {manual.sections.map((section, index) => (
          <View key={section.id} style={styles.tocItem}>
            <Text style={styles.tocNumber}>{index + 1}</Text>
            <Text>{section.title}</Text>
          </View>
        ))}
        {footer}
      </Page>
      <Page size="A4" style={styles.page}>
        {manual.sections.map((section, index) => (
          <View key={section.id} style={styles.section}>
            {/* minPresenceAhead keeps a heading from being left alone at the bottom of a page. */}
            <Text style={styles.sectionTitle} minPresenceAhead={80}>
              {index + 1}. {section.title}
            </Text>
            {section.blocks.map((block, blockIndex) => (
              <Block key={blockIndex} block={block} images={images} />
            ))}
          </View>
        ))}
        {footer}
      </Page>
    </Document>
  );
}

/** Renders a manual as a PDF; `loadImage` reads a screenshot by its public path. */
export async function renderManualPdf(manual: Manual, loadImage: (src: string) => Promise<Uint8Array>): Promise<Uint8Array> {
  const sources = [...new Set(manualImages(manual).map((image) => image.src))];
  const loaded = await Promise.all(sources.map(async (src) => [src, Buffer.from(await loadImage(src))] as const));
  const buffer = await renderToBuffer(<ManualPdf manual={manual} images={new Map(loaded)} />);
  return new Uint8Array(buffer);
}
