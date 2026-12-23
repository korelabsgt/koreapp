"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, type Organization, type Quote } from "@/lib/bms/types";

function hexToRgb(hex: string | null | undefined): [number, number, number] {
  const safe = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#B7494E";
  return [
    parseInt(safe.slice(1, 3), 16),
    parseInt(safe.slice(3, 5), 16),
    parseInt(safe.slice(5, 7), 16),
  ];
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadQuotePdf(
  quote: Quote,
  organization: Organization | null,
) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const primaryRgb = hexToRgb(organization?.primary_color);
  const currency = organization?.currency || "GTQ";

  // Top accent bar
  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 8, "F");

  // Organization Logo
  let textStartX = 40;
  const logoCandidate =
    organization?.logo_signed_url ||
    (organization?.logo_url &&
    (organization.logo_url.startsWith("http") ||
      organization.logo_url.startsWith("/"))
      ? organization.logo_url
      : "/kore/kore.png");

  const logoData = await fetchImageAsDataUrl(logoCandidate);
  if (logoData) {
    try {
      doc.addImage(logoData, "PNG", 40, 28, 56, 36, undefined, "FAST");
      textStartX = 108;
    } catch {
      textStartX = 40;
    }
  }

  // Organization details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(24, 24, 27);
  doc.text(organization?.name || "kore", textStartX, 42);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 91);
  if (organization?.legal_name) {
    doc.text(organization.legal_name, textStartX, 55);
  }
  doc.text(`NIT: ${organization?.tax_id || "CF"}`, textStartX, 68);

  // Quote number block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...primaryRgb);
  doc.text("COTIZACIÓN", pageWidth - 40, 42, { align: "right" });

  doc.setFontSize(10);
  doc.setTextColor(24, 24, 27);
  doc.text(quote.quote_number, pageWidth - 40, 57, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 91);
  doc.text(
    `Estado: ${quote.status}`,
    pageWidth - 40,
    70,
    { align: "right" },
  );
  if (quote.valid_until) {
    doc.text(`Válida hasta: ${quote.valid_until}`, pageWidth - 40, 83, {
      align: "right",
    });
  }

  // Divider
  doc.setDrawColor(228, 228, 231);
  doc.line(40, 98, pageWidth - 40, 98);

  // Client block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...primaryRgb);
  doc.text("PREPARADO PARA", 40, 118);

  doc.setFontSize(12);
  doc.setTextColor(24, 24, 27);
  doc.text(quote.cliente?.nombre || "Cliente no especificado", 40, 134);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 91);
  let clientY = 148;
  if (quote.cliente?.legal_name) {
    doc.text(`Razón social: ${quote.cliente.legal_name}`, 40, clientY);
    clientY += 12;
  }
  doc.text(`NIT: ${quote.cliente?.nit || "CF"}`, 40, clientY);
  clientY += 12;
  if (quote.cliente?.correo || quote.cliente?.telefono) {
    doc.text(
      [quote.cliente?.correo, quote.cliente?.telefono]
        .filter(Boolean)
        .join("  ·  "),
      40,
      clientY,
    );
  }

  // Quote Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(24, 24, 27);
  doc.text(quote.title, 40, 196);

  // Items table
  const tableBody = (quote.items || []).map((item) => [
    item.description,
    String(item.quantity),
    formatCurrency(item.unit_price, currency),
    formatCurrency(item.discount, currency),
    formatCurrency(item.line_total, currency),
  ]);

  autoTable(doc, {
    startY: 210,
    head: [["Descripción", "Cant.", "Precio Unit.", "Descuento", "Total"]],
    body: tableBody,
    headStyles: {
      fillColor: primaryRgb,
      textColor: 255,
      fontSize: 9,
      fontStyle: "bold",
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [39, 39, 42],
    },
    columnStyles: {
      1: { halign: "center", cellWidth: 50 },
      2: { halign: "right", cellWidth: 85 },
      3: { halign: "right", cellWidth: 80 },
      4: { halign: "right", cellWidth: 90, fontStyle: "bold" },
    },
    margin: { left: 40, right: 40 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY || 280;

  // Totals
  const totalsX = pageWidth - 200;
  let ty = finalY + 24;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 91);
  doc.text("Subtotal:", totalsX, ty);
  doc.text(formatCurrency(quote.subtotal, currency), pageWidth - 40, ty, {
    align: "right",
  });

  ty += 16;
  doc.text("Descuentos:", totalsX, ty);
  doc.text(
    `- ${formatCurrency(quote.discount_total, currency)}`,
    pageWidth - 40,
    ty,
    { align: "right" },
  );

  ty += 8;
  doc.setDrawColor(...primaryRgb);
  doc.line(totalsX, ty, pageWidth - 40, ty);
  ty += 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...primaryRgb);
  doc.text("TOTAL:", totalsX, ty);
  doc.text(formatCurrency(quote.total, currency), pageWidth - 40, ty, {
    align: "right",
  });

  // Notes & Terms
  let noteY = Math.max(ty + 30, finalY + 70);
  if (quote.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text("NOTAS", 40, noteY);
    noteY += 13;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(82, 82, 91);
    const lines = doc.splitTextToSize(quote.notes, pageWidth - 80);
    doc.text(lines, 40, noteY);
    noteY += lines.length * 12 + 12;
  }

  if (quote.terms) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text("TÉRMINOS Y CONDICIONES", 40, noteY);
    noteY += 13;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(82, 82, 91);
    const lines = doc.splitTextToSize(quote.terms, pageWidth - 80);
    doc.text(lines, 40, noteY);
  }

  doc.save(`${quote.quote_number}.pdf`);
}
