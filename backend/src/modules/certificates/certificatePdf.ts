// Certificates to print on A4 paper, one page each, lying down.
import PDFDocument from "pdfkit";
import { emailLogo } from "../../services/emailTemplate.js";
import { pdfDate, pdfText } from "../../services/pdf.js";
import type { CollegeCertificateRecord } from "./collegeCertificate.model.js";

const WIDTH = 841.89;
const HEIGHT = 595.28;
const SIDE = 90; // kept free on the left and right
const TEXT = WIDTH - 2 * SIDE;
const GREEN = "#1b6b34";
const GREY = "#555555";

type Doc = PDFKit.PDFDocument;

function line(doc: Doc, text: string, y: number, size: number, font = "Times-Roman", color = "black") {
  // A long name or course is made smaller until it fits on one line.
  let fitted = size;
  while (fitted > 10 && doc.font(font).fontSize(fitted).widthOfString(pdfText(text)) > TEXT) fitted--;
  doc.font(font).fontSize(fitted).fillColor(color).text(pdfText(text), SIDE, y + (size - fitted) / 2, { width: TEXT, align: "center", lineBreak: false });
}

function drawCertificate(doc: Doc, c: CollegeCertificateRecord) {
  doc.lineWidth(3).strokeColor(GREEN).rect(24, 24, WIDTH - 48, HEIGHT - 48).stroke();
  doc.lineWidth(0.75).rect(32, 32, WIDTH - 64, HEIGHT - 64).stroke();
  const logo = emailLogo();
  if (logo) doc.image(logo, WIDTH / 2 - 38, 46, { fit: [76, 76], align: "center" });
  line(doc, "PETAL LADIES VOCATIONAL TRAINING CENTER", 130, 21, "Times-Bold", GREEN);
  line(doc, "P.O. Box 659 - 20117 Naivasha", 156, 11, "Times-Roman", GREY);
  line(doc, "Certificate of Completion", 180, 30, "Times-BoldItalic");
  line(doc, "This is to certify that", 226, 14, "Times-Italic", GREY);
  line(doc, c.name, 248, 28, "Times-Bold");
  line(doc, `Admission number ${c.admissionNo}`, 282, 12, "Times-Roman", GREY);
  line(doc, "has completed the college's short course in", 304, 14, "Times-Italic", GREY);
  line(doc, c.course, 326, 24, "Times-Bold", GREEN);
  line(doc, `on ${pdfDate(c.completedOn)}`, 358, 14, "Times-Italic", GREY);

  if (c.units.length > 0) {
    const units = pdfText(`Units covered: ${c.units.join(" · ")}`);
    doc.font("Times-Roman").fontSize(11);
    if (doc.heightOfString(units, { width: TEXT }) > 58) doc.fontSize(8);
    doc.fillColor("black").text(units, SIDE, 386, { width: TEXT, height: 60, align: "center", ellipsis: true });
  }

  doc.lineWidth(0.5).strokeColor("black");
  for (const [x, label] of [[SIDE, "Principal"], [WIDTH - SIDE - 200, "College stamp and date"]] as const) {
    doc.moveTo(x, 498).lineTo(x + 200, 498).stroke();
    doc.font("Times-Roman").fontSize(11).fillColor("black").text(label, x, 502, { width: 200, align: "center", lineBreak: false });
  }
  line(doc, `Certificate no. ${c.number} · Issued on ${pdfDate(c.issuedOn)}`, 528, 11, "Times-Bold");
  line(doc, "The college's own certificate for a short course. It is not a TVET CDACC certificate.", 544, 9, "Times-Roman", GREY);
}

export async function certificatesPdf(certificates: CollegeCertificateRecord[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: [WIDTH, HEIGHT], margin: 0, autoFirstPage: false, info: { Title: "Certificates", Author: "Petal Ladies VTC" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  for (const certificate of certificates) {
    doc.addPage();
    drawCertificate(doc, certificate);
  }
  doc.end();
  return done;
}
