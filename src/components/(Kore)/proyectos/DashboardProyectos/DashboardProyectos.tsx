"use client";

import { motion, AnimatePresence, animate, useMotionValue, useMotionValueEvent } from "framer-motion";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Monitor,
  Banknote,
  Plus,
  CirclePlus,
  Download,
  FileDown,
  Search,
  ScanSearch,
  ChevronRight,
  ChevronsRight,
  PieChart as LucidePieChart,
  FolderKanban,
  CircleDollarSign,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Calendar,
  CalendarDays,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  ArrowDownAZ,
  ArrowUpAZ,
  Clock,
  History,
  CaseSensitive,
} from "lucide";
import { ArrowLeft, Check, ChevronDown as ChevronDownIcon, RefreshCw } from "lucide-react";
import { MorphIcon } from "morphicons/react";
import { cn } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Sector,
  Rectangle,
} from "recharts";
import { useProyectos } from "@/components/(Kore)/proyectos/lib/hooks";
import { getProyectoVerPath, ESTADO_PROYECTO_CHART_COLOR, getEstadoProyectoBadgeClass } from "@/components/(Kore)/proyectos/lib/helpers";
import {
  ESTADOS_PROYECTO,
  type EstadoProyecto,
  normalizeEstadoProyecto,
  Proyecto,
} from "@/components/(Kore)/proyectos/lib/zod";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRProyecto from "../QRProyecto/QRProyecto";
import { RangeDateSegmentInput } from "./RangeDateSegmentInput";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
  koreTableOutlineButtonClass,
  koreTableSearchInputClass,
  koreTableToolbarGridClass,
  koreTableToolbarSectionClass,
  KoreTableFillerRows,
  KoreTablePaginationFooter,
} from "@/components/ui/kore-table";
import type { SigetTablaPageSizeValue } from "@/components/ui/siget-tabla-page-size-select";
import {
  sigetTablaAccionesMenuBotonClass,
  sigetTablaCeldaAccionesClass,
  sigetTablaCeldaBotonCentrarClass,
  sigetTablaCeldaBotonHeaderClass,
} from "@/components/ui/siget-tabla-acciones-ui";
import {
  SigetMobileRecordFooter,
  SigetMobileRecordHeader,
  SigetMobileRecordList,
  SigetMobileRecordMeta,
  SigetMobileRecordMetaRow,
  SigetMobileRecordRow,
  sigetMobileRecordMetaIconClass,
} from "@/components/ui/siget-mobile-record";


// TypeScript declaration for the Lordicon web component
/* eslint-disable @typescript-eslint/no-namespace */
declare global {
  namespace JSX {
    interface IntrinsicElements {
      "lord-icon": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        trigger?: string;
        colors?: string;
        style?: React.CSSProperties;
      };
    }
  }
}
/* eslint-enable @typescript-eslint/no-namespace */

type EstadoPieSectorProps = {
  index?: number;
  outerRadius?: number;
  innerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  cx?: number;
  cy?: number;
  fill?: string;
};

const ESTADO_PIE_ACTIVE_OUTER_OFFSET = 5;
const INGRESO_BAR_PRECIO_COLOR = "#B7494E";
const INGRESO_BAR_COMISION_COLOR = "#22c55e";
const INGRESO_BAR_IVA_COLOR = "#0ea5e9";

type IngresoBarPoint = {
  name: string;
  dateStr?: string;
  precio: number;
  comision: number;
  iva: number;
  neto: number;
  sortKey?: number;
};

function IngresoBarTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload: IngresoBarPoint }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload;

  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white shadow-xl">
      <p className="mb-1.5 font-bold">{label}</p>
      {point.comision > 0 ? (
        <p>Comisión: Q {point.comision.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
      ) : null}
      {point.iva > 0 ? (
        <p>IVA: Q {point.iva.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
      ) : null}
      <p>Precio: Q {point.precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}</p>
    </div>
  );
}

const INGRESO_BAR_SEGMENT_RADIUS = 8;
const INGRESO_BAR_SIZE = 16;

type IngresoBarShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
};

function IngresoOverlayBarShape(props: IngresoBarShapeProps) {
  const { x = 0, y = 0, width = 0, height = 0, fill } = props;
  if (height <= 0 || width <= 0) return null;

  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
      radius={[INGRESO_BAR_SEGMENT_RADIUS, INGRESO_BAR_SEGMENT_RADIUS, 0, 0]}
    />
  );
}

const ESTADO_PIE_CENTER_EASE = [0.4, 0, 0.2, 1] as const;
const ESTADO_PIE_MOTION = {
  duration: 0.35,
  ease: ESTADO_PIE_CENTER_EASE,
} as const;

const ESTADO_TABLE_BADGE_CLASS =
  "inline-flex w-[7rem] items-center justify-center px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border";

function ProyectoEstadoBadge({
  estado,
  className,
}: {
  estado: string;
  className?: string;
}) {
  const normalized = normalizeEstadoProyecto(estado);

  return (
    <span className="inline-flex overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={normalized}
          initial={{ opacity: 0, y: 8, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.9 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "inline-flex items-center rounded border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider",
            getEstadoProyectoBadgeClass(estado),
            className,
          )}
        >
          {normalized}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const ROW_HOVER_TEXT_CLASS =
  "text-black dark:text-white transition-colors group-hover:text-celeste-kore";
const ROW_ACCENT_CLASS = "text-celeste-kore transition-colors group-hover:text-celeste-kore";

function EstadoPieSector({
  activeIndex,
  cornerRadius,
  ...props
}: EstadoPieSectorProps & { activeIndex: number; cornerRadius: number }) {
  const isActive = props.index === activeIndex && activeIndex >= 0;
  const baseOuter = typeof props.outerRadius === "number" ? props.outerRadius : 0;
  const motionOuter = useMotionValue(baseOuter);
  const [outerRadius, setOuterRadius] = useState(baseOuter);

  useMotionValueEvent(motionOuter, "change", setOuterRadius);

  useEffect(() => {
    const target = isActive ? baseOuter + ESTADO_PIE_ACTIVE_OUTER_OFFSET : baseOuter;
    return animate(motionOuter, target, ESTADO_PIE_MOTION).stop;
  }, [baseOuter, isActive, motionOuter]);

  return <Sector {...props} outerRadius={outerRadius} cornerRadius={cornerRadius} />;
}

const PROYECTOS_TABLE_SHELL_CLASS = koreTableCardShellClass;

const PROYECTOS_TABLE_HEAD_CLASS = koreTableHeadRowClass;

const PROYECTOS_TABLE_SEARCH_CLASS = koreTableSearchInputClass;

const PROYECTO_SORT_OPTIONS = [
  { value: "newest", label: "Más reciente", shortLabel: "Reciente", icon: ArrowDownWideNarrow, iconActive: Clock },
  { value: "oldest", label: "Menos reciente", shortLabel: "Antiguo", icon: ArrowUpWideNarrow, iconActive: History },
  { value: "alphabetical", label: "A-Z", shortLabel: "A-Z", icon: ArrowDownAZ, iconActive: CaseSensitive },
  { value: "alphabetical-desc", label: "Z-A", shortLabel: "Z-A", icon: ArrowUpAZ, iconActive: CaseSensitive },
] as const;

function ProyectosDashboardLoading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 py-16 text-muted-foreground">
      <RefreshCw size={32} className="animate-spin text-celeste-kore" />
      <p className="text-sm font-bold uppercase tracking-widest">Cargando</p>
    </div>
  );
}

type ProyectoSort = (typeof PROYECTO_SORT_OPTIONS)[number]["value"];

type LucideIconData = typeof Monitor;

const GT_MONTH_ABBR = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"] as const;

function getGtDateParts(date: Date) {
  const gt = { timeZone: "America/Guatemala" } as const;
  const weekdayRaw = date.toLocaleDateString("es-GT", { ...gt, weekday: "short" });
  const weekday = `${weekdayRaw.charAt(0).toUpperCase()}${weekdayRaw.slice(1).replace(/\.$/, "")}`;
  const day = date.toLocaleDateString("en-US", { ...gt, day: "2-digit" });
  const monthIndex = Number(date.toLocaleDateString("en-US", { ...gt, month: "numeric" })) - 1;
  const year = date.toLocaleDateString("en-US", { ...gt, year: "2-digit" });

  return {
    weekday,
    day,
    month: GT_MONTH_ABBR[monthIndex] ?? "---",
    year,
  };
}

function ProyectoTableFecha({ dateStr }: { dateStr: string | null | undefined }) {
  if (!dateStr) {
    return <p className={cn("text-[10px] font-semibold", ROW_HOVER_TEXT_CLASS)}>—</p>;
  }

  const date = new Date(dateStr.includes("T") ? dateStr : `${dateStr.split("T")[0]}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return <p className={cn("text-[10px] font-semibold", ROW_HOVER_TEXT_CLASS)}>—</p>;
  }

  const { weekday, day, month, year } = getGtDateParts(date);

  return (
    <p className={cn("text-[10px] font-semibold", ROW_HOVER_TEXT_CLASS)}>
      {weekday} {day}
      <span className={cn("font-black", ROW_ACCENT_CLASS)}>{month}</span>
      {year}
    </p>
  );
}

function DashboardMorphIcon({
  icon,
  iconActive,
  size = 16,
  strokeWidth = 2,
  className,
  wrapperClassName,
  engaged,
}: {
  icon: LucideIconData;
  iconActive: LucideIconData;
  size?: number;
  strokeWidth?: number;
  className?: string;
  wrapperClassName?: string;
  engaged?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const active = engaged !== undefined ? engaged : hovered;

  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center", wrapperClassName)}
      {...(engaged === undefined
        ? {
            onMouseEnter: () => setHovered(true),
            onMouseLeave: () => setHovered(false),
          }
        : {})}
    >
      <MorphIcon
        icon={active ? iconActive : icon}
        size={size}
        strokeWidth={strokeWidth}
        spring="snappy"
        className={className}
      />
    </span>
  );
}

export default function DashboardProyectos({ embedded = false }: { embedded?: boolean } = {}) {
  const router = useRouter();
  const { effectiveRole } = useUserContext();
  const isAdmin = ["super", "admin"].includes(effectiveRole);

  useEffect(() => {
    if (!["super", "admin", "proyectos"].includes(effectiveRole)) {
      router.replace("/kore");
    }
  }, [effectiveRole, router]);

  const [chartTab, setChartTab] = useState<"MES" | "RANGO">("MES");
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [showYearPicker, setShowYearPicker] = useState(false);

  const commitRangeStart = useCallback(
    (iso: string) => {
      if (iso > dateRange.end) {
        setDateRange({ start: iso, end: iso });
      } else {
        setDateRange((prev) => ({ ...prev, start: iso }));
      }
    },
    [dateRange.end],
  );

  const commitRangeEnd = useCallback(
    (iso: string) => {
      if (iso < dateRange.start) {
        setDateRange({ start: iso, end: iso });
      } else {
        setDateRange((prev) => ({ ...prev, end: iso }));
      }
    },
    [dateRange.start],
  );

  const { data: proyectos = [], isLoading: loading, refetch } = useProyectos();
  const [searchTerm, setSearchTerm] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<"ALL" | EstadoProyecto>("ALL");
  const [sortBy, setSortBy] = useState<ProyectoSort>("newest");
  const [qrProyecto, setQrProyecto] = useState<Proyecto | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState<SigetTablaPageSizeValue>(15);
  const [nuevoHovered, setNuevoHovered] = useState(false);
  const [exportHovered, setExportHovered] = useState(false);
  const [sortHovered, setSortHovered] = useState(false);
  const [searchHovered, setSearchHovered] = useState(false);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [ingresoHeaderHovered, setIngresoHeaderHovered] = useState(false);
  const [estadoChartHovered, setEstadoChartHovered] = useState(false);
  const [selectedEstadoSegment, setSelectedEstadoSegment] = useState<{
    name: string;
    value: number;
    mant: number;
    color: string;
  } | null>(null);
  const [hoveredEstadoSegment, setHoveredEstadoSegment] = useState<{
    name: string;
    value: number;
    mant: number;
    color: string;
  } | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, estadoFilter, itemsPerPage, sortBy]);

  useEffect(() => {
    if (qrProyecto && proyectos.length > 0) {
      const updated = proyectos.find((p: Proyecto) => p.id === qrProyecto.id);
      if (updated) {
        setQrProyecto(updated);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectos, qrProyecto?.id]);

  // Load Lordicon script
  useEffect(() => {
    if (!document.querySelector('script[src="https://cdn.lordicon.com/lordicon.js"]')) {
      const script = document.createElement('script');
      script.src = 'https://cdn.lordicon.com/lordicon.js';
      document.head.appendChild(script);
    }
  }, []);

  const exportarPDF = () => {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const now = new Date();
    const fechaReporte = now.toLocaleDateString("es-GT", { day: "2-digit", month: "long", year: "numeric" });

    // ── Top border strip ──
    doc.setFillColor(183, 73, 78);
    doc.rect(0, 0, pageW, 4, "F");

    // ── Fondo header (Light) ──
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 4, pageW, 34, "F");

    // ── Título KORE ──
    doc.setTextColor(183, 73, 78);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("KORE", 14, 16);

    doc.setTextColor(100, 116, 139);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("SISTEMA INTEGRAL DE GESTIÓN", 14, 22);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("REPORTE DE PROYECTOS", 14, 32);

    // ── Fecha ──
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(`Generado: ${fechaReporte}`, pageW - 14, 32, { align: "right" });

    // ── Tarjetas resumen ──
    const totalComisiones = proyectos.reduce((acc, p) => {
      const precio = Number(p.precio) || 0;
      return acc + (p.aplica_vendedor ? precio * (Number(p.porcentaje_vendedor) || 0) / 100 : 0);
    }, 0);
    const totalIva = proyectos.reduce((acc, p) => {
      const precio = Number(p.precio) || 0;
      return acc + (p.aplica_iva ? precio * (Number(p.porcentaje_iva) || 0) / 100 : 0);
    }, 0);

    const cards = [
      { label: "TOTAL PROYECTOS", value: String(summary.count), color: [183, 73, 78] as [number, number, number] },
      { label: "INGRESOS TOTALES", value: `Q${summary.totalPrecio.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: [71, 85, 105] as [number, number, number] },
      { label: "COMISIONES", value: `Q${totalComisiones.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: [71, 85, 105] as [number, number, number] },
      { label: "IVA TOTAL", value: `Q${totalIva.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: [71, 85, 105] as [number, number, number] },
      { label: "MANT. MENSUAL", value: `Q${summary.totalMantenimiento.toLocaleString("en-US", { minimumFractionDigits: 2 })}`, color: [183, 73, 78] as [number, number, number] },
    ];

    const cardW = (pageW - 28 - (cards.length - 1) * 4) / cards.length;
    cards.forEach((card, i) => {
      const x = 14 + i * (cardW + 4);
      const y = 44;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(x, y, cardW, 22, 3, 3, "F");
      doc.setDrawColor(...card.color);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, y, cardW, 22, 3, 3, "S");
      doc.setTextColor(...card.color);
      doc.setFontSize(6);
      doc.setFont("helvetica", "bold");
      doc.text(card.label, x + cardW / 2, y + 7, { align: "center" });
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.text(card.value, x + cardW / 2, y + 16, { align: "center" });
    });

    // ── Tabla ──
    const tableRows = filteredProyectos.map((p) => {
      const precio = Number(p.precio) || 0;
      const comision = p.aplica_vendedor ? precio * (Number(p.porcentaje_vendedor) || 0) / 100 : 0;
      const desarrollo = p.aplica_desarrollo ? precio * (Number(p.porcentaje_desarrollo) || 0) / 100 : 0;
      const iva = p.aplica_iva ? precio * (Number(p.porcentaje_iva) || 0) / 100 : 0;
      const docPct = p.aplica_doc ? precio * (Number(p.porcentaje_doc) || 0) / 100 : 0;
      const restante = precio - comision - desarrollo - iva - docPct;
      const code = p.id.replace(/-/g, "").slice(0, 6).toUpperCase();
      const shortCode = code.slice(0, 3) + "-" + code.slice(3, 6);
      return [
        shortCode,
        p.nombre || "",
        p.cliente_nombre || "N/A",
        p.vendedor_nombre || "N/A",
        p.desarrollador_nombre || "N/A",
        normalizeEstadoProyecto(p.estado),
        `Q${precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        comision > 0 ? `Q${comision.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—",
        desarrollo > 0 ? `Q${desarrollo.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—",
        iva > 0 ? `Q${iva.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "—",
        `Q${restante.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
      ];
    });

    autoTable(doc, {
      startY: 72,
      head: [["Código", "Proyecto", "Cliente", "Vendedor", "Dev", "Estado", "Precio", "Comisión", "Desarrollo", "IVA", "Saldo Final"]],
      body: tableRows,
      theme: "grid",
      styles: {
        fontSize: 7,
        cellPadding: 3,
        textColor: [51, 65, 85],
        fillColor: [255, 255, 255],
        lineColor: [226, 232, 240],
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [183, 73, 78],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7,
        halign: "center",
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { halign: "center", fontStyle: "bold", textColor: [183, 73, 78] },
        5: { halign: "center" },
        6: { halign: "right" },
        7: { halign: "right" },
        8: { halign: "right" },
        9: { halign: "right" },
        10: { halign: "right" },
        11: { halign: "right", fontStyle: "bold", textColor: [183, 73, 78] },
      },
      didDrawPage: (data) => {
        const pageH = doc.internal.pageSize.getHeight();
        doc.setFillColor(248, 250, 252);
        doc.rect(0, pageH - 10, pageW, 10, "F");
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.1);
        doc.line(0, pageH - 10, pageW, pageH - 10);
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(6);
        doc.text(`© ${now.getFullYear()} Kore — Reporte generado el ${fechaReporte}`, 14, pageH - 3);
        doc.text(`Pág. ${data.pageNumber}`, pageW - 14, pageH - 3, { align: "right" });
      },
    });

    doc.save(`kore-proyectos-${now.toISOString().split("T")[0]}.pdf`);
  };

  // --- DERIVED DATA ---
  const summary = useMemo(() => {
    let totalPrecio = 0;
    let totalIva = 0;
    let totalComisiones = 0;
    let totalMantenimiento = 0;

    proyectos.forEach(p => {
      const precio = Number(p.precio) || 0;
      totalPrecio += precio;
      if (p.aplica_iva) totalIva += precio * (Number(p.porcentaje_iva) || 0) / 100;
      if (p.aplica_vendedor) totalComisiones += precio * (Number(p.porcentaje_vendedor) || 0) / 100;
      totalMantenimiento += Number(p.mantenimiento) || 0;
    });

    return { totalPrecio, totalIva, totalComisiones, totalMantenimiento, count: proyectos.length };
  }, [proyectos]);

  const pieLegendItems = useMemo(() => {
    const counts: Record<EstadoProyecto, { count: number; mant: number }> = {
      "En curso": { count: 0, mant: 0 },
      "En revisión": { count: 0, mant: 0 },
      "En pausa": { count: 0, mant: 0 },
      Finalizado: { count: 0, mant: 0 },
    };

    proyectos.forEach((p) => {
      const estado = normalizeEstadoProyecto(p.estado);
      counts[estado].count += 1;
      counts[estado].mant += Number(p.monto_mensual_fijo ?? p.mantenimiento) || 0;
    });

    return ESTADOS_PROYECTO.map((name) => ({
      name,
      value: counts[name].count,
      mant: counts[name].mant,
      color: ESTADO_PROYECTO_CHART_COLOR[name],
    }));
  }, [proyectos]);

  const pieChartSegments = useMemo(
    () => pieLegendItems.filter((item) => item.value > 0),
    [pieLegendItems],
  );

  const pieHasMultipleSegments = pieChartSegments.length > 1;

  const activeEstadoSegment = hoveredEstadoSegment ?? selectedEstadoSegment;

  const activeEstadoPieIndex =
    activeEstadoSegment && activeEstadoSegment.value > 0
      ? pieChartSegments.findIndex((item) => item.name === activeEstadoSegment.name)
      : -1;

  const renderEstadoPieSector = useCallback(
    (props: EstadoPieSectorProps) => (
      <EstadoPieSector
        {...props}
        activeIndex={activeEstadoPieIndex}
        cornerRadius={pieHasMultipleSegments ? 6 : 0}
      />
    ),
    [activeEstadoPieIndex, pieHasMultipleSegments],
  );

  const barData = useMemo(() => {
    if (chartTab === "RANGO") {
      const start = new Date(dateRange.start + "T00:00:00");
      const end = new Date(dateRange.end + "T23:59:59");
      const data: { name: string; dateStr?: string; precio: number; comision: number; iva: number; sortKey?: number }[] = [];

      // Creamos un mapa para agrupar
      const diffDays = Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays <= 45) {
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          data.push({ name: d.getDate().toString(), dateStr: d.toISOString().split('T')[0], precio: 0, comision: 0, iva: 0 });
        }
        proyectos.forEach(p => {
          const pDate = new Date(p.created_at);
          if (pDate >= start && pDate <= end) {
            const s = pDate.toISOString().split('T')[0];
            const item = data.find(i => i.dateStr === s);
            if (item) {
              const precio = Number(p.precio) || 0;
              item.precio += precio;
              if (p.aplica_vendedor) item.comision += precio * (Number(p.porcentaje_vendedor) || 0) / 100;
              if (p.aplica_iva) item.iva += precio * (Number(p.porcentaje_iva) || 0) / 100;
            }
          }
        });
      } else {
        const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
        // Agrupación por mes si el rango es largo
        proyectos.forEach(p => {
          const pDate = new Date(p.created_at);
          if (pDate >= start && pDate <= end) {
            const mName = months[pDate.getMonth()] + " " + pDate.getFullYear().toString().slice(2);
            let item = data.find(i => i.name === mName);
            if (!item) {
              item = { name: mName, precio: 0, comision: 0, iva: 0, sortKey: pDate.getFullYear() * 100 + pDate.getMonth() };
              data.push(item);
            }
            const precio = Number(p.precio) || 0;
            item.precio += precio;
            if (p.aplica_vendedor) item.comision += precio * (Number(p.porcentaje_vendedor) || 0) / 100;
            if (p.aplica_iva) item.iva += precio * (Number(p.porcentaje_iva) || 0) / 100;
          }
        });
        data.sort((a, b) => (a.sortKey ?? 0) - (b.sortKey ?? 0));
      }
      return data;
    }

    const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    const dataByMonth = Array.from({ length: 12 }, (_, i) => ({
      name: months[i],
      precio: 0,
      comision: 0,
      iva: 0,
    }));

    proyectos.forEach((p) => {
      const date = new Date(p.created_at);
      if (date.getFullYear() === selectedYear) {
        const m = date.getMonth();
        const precio = Number(p.precio) || 0;
        dataByMonth[m].precio += precio;
        if (p.aplica_vendedor) dataByMonth[m].comision += precio * (Number(p.porcentaje_vendedor) || 0) / 100;
        if (p.aplica_iva) dataByMonth[m].iva += precio * (Number(p.porcentaje_iva) || 0) / 100;
      }
    });

    return dataByMonth;
  }, [proyectos, chartTab, dateRange, selectedYear]);

  const chartBarData = useMemo<IngresoBarPoint[]>(
    () =>
      barData.map((item) => ({
        ...item,
        neto: Math.max(0, item.precio - item.comision - item.iva),
      })),
    [barData],
  );

  const filteredProyectos = useMemo(() => {
    let result = [...proyectos];
    if (estadoFilter !== "ALL") {
      result = result.filter(
        (p) => normalizeEstadoProyecto(p.estado) === estadoFilter,
      );
    }
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((p) => {
        const clean = p.id.replace(/-/g, "").slice(0, 6).toLowerCase();
        const code = `${clean.slice(0, 3)}-${clean.slice(3, 6)}`;
        return (
          p.nombre?.toLowerCase().includes(lower) ||
          p.cliente_nombre?.toLowerCase().includes(lower) ||
          p.vendedor_nombre?.toLowerCase().includes(lower) ||
          code.includes(lower)
        );
      });
    }

    return [...result].sort((a, b) => {
      if (sortBy === "alphabetical") {
        return (a.nombre || "").localeCompare(b.nombre || "", "es");
      }
      if (sortBy === "alphabetical-desc") {
        return (b.nombre || "").localeCompare(a.nombre || "", "es");
      }
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();
      return sortBy === "newest" ? dateB - dateA : dateA - dateB;
    });
  }, [proyectos, estadoFilter, searchTerm, sortBy]);

  const resolvedItemsPerPage = useMemo(
    () => (itemsPerPage === "all" ? Math.max(filteredProyectos.length, 1) : itemsPerPage),
    [filteredProyectos.length, itemsPerPage],
  );

  const totalPages = useMemo(() => {
    return Math.ceil(filteredProyectos.length / resolvedItemsPerPage) || 1;
  }, [filteredProyectos, resolvedItemsPerPage]);

  const paginatedProyectos = useMemo(() => {
    const startIndex = (currentPage - 1) * resolvedItemsPerPage;
    return filteredProyectos.slice(startIndex, startIndex + resolvedItemsPerPage);
  }, [filteredProyectos, currentPage, resolvedItemsPerPage]);

  // Proyectos con fecha de entrega para la vista de usuarios normales
  const proyectosConFecha = useMemo(() => {
    return proyectos
      .filter((p): p is Proyecto & { fecha_entrega: string } => Boolean(p.fecha_entrega))
      .sort((a, b) => new Date(a.fecha_entrega).getTime() - new Date(b.fecha_entrega).getTime());
  }, [proyectos]);

  // Genera código corto: primeros 6 chars del UUID con guion en medio → "a1b-2c3"
  const getCode = (id: string) => {
    const clean = id.replace(/-/g, "").slice(0, 6).toUpperCase();
    return clean.slice(0, 3) + "-" + clean.slice(3, 6);
  };

  const formatDate = (dateStr: string) => {
    const part = dateStr.split("T")[0];
    const date = new Date(part + "T00:00:00");
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("es-GT", { day: "2-digit", month: "short", year: "numeric" });
  };

  const getDaysUntil = (dateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const activeSortIndex = PROYECTO_SORT_OPTIONS.findIndex((option) => option.value === sortBy);
  const activeSort =
    PROYECTO_SORT_OPTIONS[activeSortIndex >= 0 ? activeSortIndex : 0];
  const nextSort =
    PROYECTO_SORT_OPTIONS[(activeSortIndex + 1 + PROYECTO_SORT_OPTIONS.length) % PROYECTO_SORT_OPTIONS.length];

  const cycleSort = () => {
    setSortBy(nextSort.value);
  };

  return (
    <div
      className={cn(
        "relative flex w-full flex-col gap-3 text-foreground sm:gap-5",
        !embedded && "mx-auto max-w-[1680px] px-0 pt-0 pb-8 md:px-6 md:pt-2",
      )}
    >
      {loading ? (
        <ProyectosDashboardLoading />
      ) : (
        <>
      {/* ========== ADMIN VIEW: Summary Cards + Charts + Full Table ========== */}
      {isAdmin && (
        <>
          {!embedded ? (
            <header className="flex flex-wrap items-end justify-between gap-2 px-3 md:px-0">
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => router.push("/kore/proyectos")}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
                >
                  <ArrowLeft className="size-3.5" />
                  Volver
                </button>
                <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                  Gestión de <span className="text-primary">Proyectos</span>
                </h1>
              </div>
              <ModuleInboxButton module="projects" />
            </header>
          ) : null}

          {/* TABLE SECTION - Admin only (Rendered FIRST) */}
          <div className={PROYECTOS_TABLE_SHELL_CLASS}>
            <div className={koreTableAccentBarClass} aria-hidden />
            <div className={koreTableToolbarSectionClass}>
              <div className={koreTableToolbarGridClass}>
                <div
                  className="relative min-w-0 w-full"
                  onMouseEnter={() => setSearchHovered(true)}
                  onMouseLeave={() => setSearchHovered(false)}
                >
                  <DashboardMorphIcon
                    icon={Search}
                    iconActive={ScanSearch}
                    size={16}
                    className="text-muted-foreground"
                    wrapperClassName="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
                    engaged={searchHovered}
                  />
                  <input
                    type="search"
                    placeholder="Buscar por proyecto, cliente o código..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={PROYECTOS_TABLE_SEARCH_CLASS}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 max-lg:grid max-lg:w-full max-lg:grid-cols-2">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Filtrar por estado"
                        className="inline-flex h-11 min-w-[148px] shrink-0 cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-xl border border-primary bg-transparent px-3.5 text-sm font-bold text-primary shadow-none transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 max-lg:w-full"
                      >
                        <span className="inline-flex items-center gap-2 truncate">
                          {estadoFilter === "ALL" ? (
                            "Todos"
                          ) : (
                            <>
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    ESTADO_PROYECTO_CHART_COLOR[estadoFilter],
                                }}
                              />
                              <span>{estadoFilter}</span>
                            </>
                          )}
                        </span>
                        <ChevronDownIcon className="size-4 shrink-0 opacity-80" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      sideOffset={6}
                      className="min-w-[170px] rounded-xl border border-border bg-white p-1 shadow-xl data-[state=open]:animate-none data-[state=closed]:animate-none dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <DropdownMenuItem
                        onSelect={() => setEstadoFilter("ALL")}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm font-bold"
                      >
                        <span>Todos</span>
                        {estadoFilter === "ALL" ? (
                          <Check className="size-4 shrink-0 text-primary" />
                        ) : null}
                      </DropdownMenuItem>
                      {pieLegendItems.map((item) => (
                        <DropdownMenuItem
                          key={item.name}
                          onSelect={() => setEstadoFilter(item.name)}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm font-bold"
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            <span>{item.name}</span>
                          </span>
                          {estadoFilter === item.name ? (
                            <Check className="size-4 shrink-0 text-primary" />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <button
                    type="button"
                    onClick={cycleSort}
                    onMouseEnter={() => setSortHovered(true)}
                    onMouseLeave={() => setSortHovered(false)}
                    title={sortHovered ? nextSort.label : activeSort.label}
                    aria-label={sortHovered ? `Siguiente: ${nextSort.label}` : activeSort.label}
                    className={cn(koreTableOutlineButtonClass, "lg:w-[132px]")}
                  >
                    <MorphIcon
                      icon={sortHovered ? nextSort.icon : activeSort.icon}
                      size={16}
                      strokeWidth={2.25}
                      spring="snappy"
                      className="text-current"
                    />
                    {sortHovered ? nextSort.shortLabel : activeSort.shortLabel}
                  </button>
                  <button
                    type="button"
                    onClick={exportarPDF}
                    onMouseEnter={() => setExportHovered(true)}
                    onMouseLeave={() => setExportHovered(false)}
                    className={koreTableOutlineButtonClass}
                  >
                    <DashboardMorphIcon
                      icon={Download}
                      iconActive={FileDown}
                      size={16}
                      className="text-current"
                      engaged={exportHovered}
                    />
                    Exportar PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/kore/proyectos/nuevo")}
                    onMouseEnter={() => setNuevoHovered(true)}
                    onMouseLeave={() => setNuevoHovered(false)}
                    className={koreTableOutlineButtonClass}
                  >
                    <DashboardMorphIcon
                      icon={Plus}
                      iconActive={CirclePlus}
                      size={16}
                      className="text-current"
                      engaged={nuevoHovered}
                    />
                    Añadir
                  </button>
                </div>
              </div>
            </div>

            {filteredProyectos.length === 0 ? (
              <div className="border-t border-border py-14 text-center text-sm font-semibold text-muted-foreground dark:border-zinc-700/80">
                No se encontraron proyectos.
              </div>
            ) : (
              <>
                <div className="hidden w-full min-w-0 overflow-x-auto lg:block">
                    <table className="w-full border-collapse text-sm">
                      <thead className={PROYECTOS_TABLE_HEAD_CLASS}>
                        <tr>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>No.</th>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>Código</th>
                          <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>Proyecto</th>
                          <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>Cliente</th>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>Creación</th>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>Entrega</th>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>Estado</th>
                          <th className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>Precio</th>
                          <th className={cn(sigetTablaCeldaBotonHeaderClass, "px-3 text-center")}>Acc.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedProyectos.map((p, idx) => {
                          const precio = Number(p.precio) || 0;
                          const rowEngaged = hoveredRowId === p.id;
                          const rowNum = (currentPage - 1) * resolvedItemsPerPage + idx + 1;

                          return (
                            <tr
                              key={p.id}
                              onMouseEnter={() => setHoveredRowId(p.id)}
                              onMouseLeave={() => setHoveredRowId(null)}
                              onClick={() => {
                                sessionStorage.setItem("selectedProyectoId", p.id);
                                router.push(getProyectoVerPath(p));
                              }}
                              className={cn(koreTableBodyRowClass, "group cursor-pointer")}
                            >
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center font-medium tabular-nums text-muted-foreground", koreTableCellDividerClass)}>
                                {rowNum}
                              </td>
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center font-mono text-xs", koreTableCellDividerClass)}>
                                <span className="font-bold text-primary">{getCode(p.id)}</span>
                              </td>
                              <td className={cn("min-w-0 px-4 py-3.5", koreTableCellDividerClass)}>
                                <p className={cn("truncate font-semibold", ROW_HOVER_TEXT_CLASS)}>{p.nombre}</p>
                              </td>
                              <td className={cn("min-w-0 px-4 py-3.5", koreTableCellDividerClass)}>
                                <p className="truncate font-medium text-muted-foreground">
                                  {p.cliente_nombre || "Sin cliente"}
                                </p>
                              </td>
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>
                                <ProyectoTableFecha dateStr={p.created_at} />
                              </td>
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>
                                <ProyectoTableFecha dateStr={p.fecha_entrega} />
                              </td>
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-center", koreTableCellDividerClass)}>
                                <ProyectoEstadoBadge
                                  estado={p.estado}
                                  className={ESTADO_TABLE_BADGE_CLASS}
                                />
                              </td>
                              <td className={cn("w-0 whitespace-nowrap px-3 py-3.5 text-right", koreTableCellDividerClass)}>
                                <p className={cn("font-bold tabular-nums", ROW_HOVER_TEXT_CLASS)}>
                                  <span className={ROW_ACCENT_CLASS}>Q </span>
                                  {precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                                </p>
                              </td>
                              <td className={cn(sigetTablaCeldaAccionesClass, "px-3")}>
                                <div className={sigetTablaCeldaBotonCentrarClass}>
                                  <span
                                    className={cn(
                                      sigetTablaAccionesMenuBotonClass,
                                      rowEngaged ? "bg-primary/10" : "",
                                    )}
                                    aria-label="Ver detalle"
                                  >
                                    <DashboardMorphIcon
                                      icon={ChevronRight}
                                      iconActive={ChevronsRight}
                                      size={16}
                                      strokeWidth={2.5}
                                      className="text-primary"
                                      engaged={rowEngaged}
                                    />
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        <KoreTableFillerRows
                          pageSize={itemsPerPage}
                          renderedCount={paginatedProyectos.length}
                          colCount={9}
                          rowClassName="h-[57px]"
                        />
                      </tbody>
                    </table>
                  </div>

                <div className="flex w-full flex-col lg:hidden">
                  <SigetMobileRecordList>
                    {paginatedProyectos.map((p, idx) => {
                      const precio = Number(p.precio) || 0;
                      const cardDetailEngaged = hoveredRowId === p.id;
                      const rowNum = (currentPage - 1) * resolvedItemsPerPage + idx + 1;

                      return (
                        <SigetMobileRecordRow key={p.id}>
                          <SigetMobileRecordHeader
                            title={
                              <p className="line-clamp-2 text-base font-bold text-foreground">
                                {p.nombre}
                              </p>
                            }
                            badge={
                              <div className="flex shrink-0 items-center gap-1.5">
                                <code className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                                  {getCode(p.id)}
                                </code>
                                <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                                  #{rowNum}
                                </span>
                              </div>
                            }
                          />
                          <SigetMobileRecordMeta>
                            <SigetMobileRecordMetaRow
                              icon={
                                <DashboardMorphIcon
                                  icon={FolderKanban}
                                  iconActive={LucidePieChart}
                                  size={16}
                                  className={sigetMobileRecordMetaIconClass}
                                />
                              }
                            >
                              <span className="font-semibold text-primary">
                                {p.cliente_nombre || "Sin cliente"}
                              </span>
                            </SigetMobileRecordMetaRow>
                            <SigetMobileRecordMetaRow
                              icon={
                                <DashboardMorphIcon
                                  icon={Banknote}
                                  iconActive={CircleDollarSign}
                                  size={16}
                                  className={sigetMobileRecordMetaIconClass}
                                />
                              }
                            >
                              <span className="font-black tabular-nums text-foreground">
                                <span className="text-primary">Q </span>
                                {precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                              </span>
                            </SigetMobileRecordMetaRow>
                          </SigetMobileRecordMeta>
                          <SigetMobileRecordFooter
                            left={
                              <div className="flex flex-wrap items-center gap-2">
                                <ProyectoEstadoBadge estado={p.estado} />
                                {p.fecha_entrega ? (
                                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                                    {formatDate(p.fecha_entrega)}
                                  </span>
                                ) : null}
                              </div>
                            }
                            right={
                              <button
                                type="button"
                                onClick={() => {
                                  sessionStorage.setItem("selectedProyectoId", p.id);
                                  router.push(getProyectoVerPath(p));
                                }}
                                onMouseEnter={() => setHoveredRowId(p.id)}
                                onMouseLeave={() => setHoveredRowId(null)}
                                className={cn(
                                  sigetTablaAccionesMenuBotonClass,
                                  cardDetailEngaged ? "bg-primary/10" : "",
                                )}
                                aria-label="Ver detalle"
                              >
                                <DashboardMorphIcon
                                  icon={ChevronRight}
                                  iconActive={ChevronsRight}
                                  size={16}
                                  strokeWidth={2.5}
                                  className="text-primary"
                                  engaged={cardDetailEngaged}
                                />
                              </button>
                            }
                          />
                        </SigetMobileRecordRow>
                      );
                    })}
                  </SigetMobileRecordList>
                </div>

                <KoreTablePaginationFooter
                  pageSize={itemsPerPage}
                  onPageSizeChange={(next) => setItemsPerPage(next)}
                  page={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </div>

          {/* CHARTS SECTION */}
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)] lg:items-stretch">
            {/* Donut Chart */}
            <div
              className="flex h-full min-w-0 flex-col rounded-2xl border border-border bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 sm:p-6"
              onMouseEnter={() => setEstadoChartHovered(true)}
              onMouseLeave={() => setEstadoChartHovered(false)}
            >
              <div className="mb-3 flex items-center gap-2 sm:mb-4 sm:gap-3">
                <DashboardMorphIcon
                  icon={FolderKanban}
                  iconActive={LucidePieChart}
                  size={22}
                  strokeWidth={2}
                  className="shrink-0 text-celeste-kore"
                  engaged={estadoChartHovered}
                />
                <h3 className="text-xs font-black uppercase tracking-widest sm:text-sm">Estado de Proyectos</h3>
              </div>

              <div className="flex w-full min-w-0 flex-col gap-4">
                <div className="relative mx-auto aspect-square w-full max-w-full">
                  {summary.count > 0 && pieChartSegments.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieChartSegments}
                            innerRadius="64%"
                            outerRadius="90%"
                            startAngle={90}
                            endAngle={-270}
                            paddingAngle={pieHasMultipleSegments ? 2 : 0}
                            dataKey="value"
                            stroke="none"
                            isAnimationActive={false}
                            shape={renderEstadoPieSector}
                            onMouseEnter={(_: unknown, index: number) =>
                              setHoveredEstadoSegment(pieChartSegments[index] ?? null)
                            }
                            onMouseLeave={() => setHoveredEstadoSegment(null)}
                          >
                            {pieChartSegments.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <motion.div
                        layout
                        transition={{ layout: ESTADO_PIE_MOTION }}
                        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center"
                      >
                        <AnimatePresence mode="popLayout" initial={false}>
                          {activeEstadoSegment ? (
                            <motion.div
                              key={activeEstadoSegment.name}
                              layout
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{
                                ...ESTADO_PIE_MOTION,
                                layout: ESTADO_PIE_MOTION,
                              }}
                              className="mb-1.5 flex flex-col items-center gap-0.5"
                            >
                              <span className="max-w-[7rem] truncate text-[9px] font-black uppercase tracking-wider text-muted-foreground sm:max-w-[9rem]">
                                {activeEstadoSegment.name}
                              </span>
                              <div className="flex items-center justify-center gap-1.5">
                                <span
                                  className="text-sm font-black sm:text-base"
                                  style={{ color: activeEstadoSegment.color }}
                                >
                                  {activeEstadoSegment.value}
                                </span>
                                <span
                                  aria-hidden
                                  className="size-1 shrink-0 rounded-full bg-muted-foreground/55"
                                />
                                <span className="text-sm font-black text-white sm:text-base">
                                  {summary.count > 0
                                    ? Math.round(
                                        (activeEstadoSegment.value / summary.count) * 100,
                                      )
                                    : 0}
                                  %
                                </span>
                              </div>
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                        <motion.span
                          layout
                          transition={{ layout: ESTADO_PIE_MOTION }}
                          className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground sm:text-xs"
                        >
                          Total
                        </motion.span>
                        <motion.span
                          layout
                          transition={{ layout: ESTADO_PIE_MOTION }}
                          className="text-3xl font-black leading-none text-foreground sm:text-4xl"
                        >
                          {summary.count}
                        </motion.span>
                      </motion.div>
                    </>
                  ) : (
                    <div className="flex h-full min-h-[180px] w-full items-center justify-center text-xs text-muted-foreground sm:text-sm">
                      {summary.count > 0 ? null : "No hay proyectos"}
                    </div>
                  )}
                </div>

                <div className="flex w-full min-w-0 flex-col gap-2 border-t border-border/20 pt-3 sm:gap-2.5 sm:pt-4">
                  {pieLegendItems.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() =>
                        setSelectedEstadoSegment((prev) =>
                          prev?.name === item.name ? null : item,
                        )
                      }
                      onMouseEnter={() => setHoveredEstadoSegment(item)}
                      onMouseLeave={() => setHoveredEstadoSegment(null)}
                      className={cn(
                        "flex min-w-0 w-full items-center justify-between gap-3 rounded-xl bg-zinc-100/80 px-3.5 py-2.5 text-left transition-all duration-300 cursor-pointer dark:bg-zinc-800/60 sm:px-4",
                        activeEstadoSegment?.name === item.name &&
                          "font-black shadow-sm",
                      )}
                      style={
                        activeEstadoSegment?.name === item.name
                          ? {
                              backgroundColor: `color-mix(in srgb, ${item.color} 18%, transparent)`,
                              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${item.color} 42%, transparent)`,
                            }
                          : undefined
                      }
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div
                          className="h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5"
                          style={{
                            backgroundColor: item.color,
                            ...(activeEstadoSegment?.name === item.name
                              ? {
                                  boxShadow: `0 0 0 2px color-mix(in srgb, ${item.color} 40%, transparent)`,
                                }
                              : {}),
                          }}
                        />
                        <span
                          className={cn(
                            "truncate text-[11px] sm:text-xs",
                            activeEstadoSegment?.name === item.name
                              ? "font-black text-foreground"
                              : "font-semibold text-muted-foreground",
                          )}
                        >
                          {item.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                        {item.mant > 0 ? (
                          <span className="rounded border border-celeste-kore/20 bg-celeste-kore/10 px-1 py-0.5 text-[8px] font-black text-celeste-kore sm:text-[9px]">
                            Q{item.mant.toLocaleString()}
                          </span>
                        ) : null}
                        <span className="text-[10px] font-black sm:text-xs">
                          {item.value}{" "}
                          <span className="font-bold text-muted-foreground">
                            — {summary.count > 0 ? Math.round((item.value / summary.count) * 100) : 0}%
                          </span>
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bar Chart */}
            <div
              className="flex min-h-0 flex-col rounded-2xl border border-border bg-white p-4 shadow-sm dark:border-zinc-700 dark:bg-zinc-900 sm:p-6 lg:h-full"
              onMouseEnter={() => setIngresoHeaderHovered(true)}
              onMouseLeave={() => setIngresoHeaderHovered(false)}
            >

              <div className="mb-4 flex shrink-0 min-w-0 flex-col gap-3 overflow-visible sm:flex-row sm:items-center sm:justify-between lg:gap-2">
                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <DashboardMorphIcon
                    icon={CircleDollarSign}
                    iconActive={BarChart3}
                    size={22}
                    strokeWidth={2}
                    className="shrink-0 text-celeste-kore"
                    engaged={ingresoHeaderHovered}
                  />
                  <h3 className="whitespace-nowrap text-xs font-black uppercase tracking-widest text-foreground sm:text-sm">
                    Ingreso
                  </h3>
                </div>

                <div className="flex w-full min-w-0 flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-2 dark:border-zinc-700 dark:bg-zinc-900 sm:w-auto sm:flex-row sm:items-center sm:gap-1 sm:rounded-full sm:p-1">
                  <div className="flex w-full items-center gap-1 sm:inline-flex sm:w-auto">
                    {(
                      [
                        { id: "MES", label: "Mes" },
                        { id: "RANGO", label: "Rango" },
                      ] as const
                    ).map((tab) => {
                      const isActive = chartTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setChartTab(tab.id)}
                          className={cn(
                            "relative flex-1 cursor-pointer rounded-full px-3.5 py-1 text-center text-xs font-semibold transition-colors sm:flex-none",
                            isActive
                              ? "text-primary"
                              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100",
                          )}
                        >
                          {isActive ? (
                            <motion.span
                              layoutId="ingreso-chart-tab-pill"
                              className="absolute inset-0 rounded-full bg-primary/15"
                              transition={ESTADO_PIE_MOTION}
                            />
                          ) : null}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex w-full min-w-0 items-center justify-center border-t border-zinc-100 pt-2 dark:border-zinc-800 sm:w-auto sm:border-0 sm:border-l sm:border-zinc-200 sm:pt-0 sm:pl-2 sm:pr-0.5 dark:sm:border-zinc-800">
                    <AnimatePresence mode="wait" initial={false}>
                      {chartTab === "MES" && (
                        <motion.div
                          key="chart-filter-mes"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={ESTADO_PIE_MOTION}
                          className="relative z-20 w-full shrink-0 overflow-visible sm:w-auto"
                        >
                          <button
                            type="button"
                            onClick={() => setShowYearPicker(!showYearPicker)}
                            className="relative flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-white px-4 text-xs font-bold tabular-nums text-primary transition-colors hover:border-primary/60 hover:bg-primary/5 dark:bg-zinc-900 sm:w-auto sm:min-w-[6.25rem] sm:justify-between sm:px-3.5"
                          >
                            <span className="flex-1 text-center sm:text-left">
                              {selectedYear}
                            </span>
                            <DashboardMorphIcon
                              icon={ChevronDown}
                              iconActive={ChevronUp}
                              size={12}
                              className="shrink-0 text-primary max-sm:absolute max-sm:right-3"
                              engaged={showYearPicker}
                            />
                          </button>

                          <AnimatePresence>
                            {showYearPicker && (
                              <>
                                <motion.div
                                  className="fixed inset-0 z-[190] bg-transparent"
                                  onClick={() => setShowYearPicker(false)}
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                />
                                <motion.div
                                  className="absolute top-full mt-2 z-[200] w-[140px] rounded-2xl border border-border bg-white p-2.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900 flex flex-col gap-1"
                                  initial={{ opacity: 0, scale: 0.92, y: -8, x: "-50%" }}
                                  animate={{ opacity: 1, scale: 1, y: 0, x: "-50%" }}
                                  exit={{ opacity: 0, scale: 0.92, y: -8, x: "-50%" }}
                                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                                  style={{ left: "50%", originX: 0.5, originY: 0 }}
                                >
                                  {[2024, 2025, 2026, 2027, 2028].map((y) => {
                                    const isSelected = selectedYear === y;
                                    return (
                                      <motion.button
                                        key={y}
                                        type="button"
                                        onClick={() => {
                                          setSelectedYear(y);
                                          setShowYearPicker(false);
                                        }}
                                        whileHover={{ scale: 1.04, x: 2 }}
                                        whileTap={{ scale: 0.96 }}
                                        className={`w-full cursor-pointer rounded-lg py-1.5 text-center text-xs font-black transition-all ${
                                          isSelected
                                            ? "bg-primary/15 text-primary"
                                            : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                                        }`}
                                      >
                                        {y}
                                      </motion.button>
                                    );
                                  })}
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      )}

                      {chartTab === "RANGO" && (
                        <motion.div
                          key="chart-filter-rango"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={ESTADO_PIE_MOTION}
                          className="flex w-full shrink-0 flex-wrap items-center justify-center gap-1.5 sm:w-auto sm:justify-end"
                        >
                          <span className="text-[11px] font-bold text-muted-foreground">
                            Del
                          </span>
                          <RangeDateSegmentInput
                            value={dateRange.start}
                            onCommit={commitRangeStart}
                            aria-label="Fecha inicio"
                            className="h-8 rounded-full border-primary/40 bg-white dark:bg-zinc-900"
                          />
                          <span className="text-[11px] font-bold text-muted-foreground">
                            al
                          </span>
                          <RangeDateSegmentInput
                            value={dateRange.end}
                            onCommit={commitRangeEnd}
                            aria-label="Fecha fin"
                            className="h-8 rounded-full border-primary/40 bg-white dark:bg-zinc-900"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              <div className="mb-3 flex w-full shrink-0 flex-wrap items-center justify-center gap-4 sm:mb-4 sm:gap-5">
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-2 w-2 rounded-sm sm:h-2.5 sm:w-2.5"
                    style={{ backgroundColor: INGRESO_BAR_PRECIO_COLOR }}
                  />
                  <span className="text-[9px] font-bold uppercase text-muted-foreground sm:text-[10px]">Precio total</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-2 w-2 rounded-sm sm:h-2.5 sm:w-2.5"
                    style={{ backgroundColor: INGRESO_BAR_COMISION_COLOR }}
                  />
                  <span className="text-[9px] font-bold uppercase text-muted-foreground sm:text-[10px]">Comisión</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div
                    className="h-2 w-2 rounded-sm sm:h-2.5 sm:w-2.5"
                    style={{ backgroundColor: INGRESO_BAR_IVA_COLOR }}
                  />
                  <span className="text-[9px] font-bold uppercase text-muted-foreground sm:text-[10px]">IVA</span>
                </div>
              </div>

              <div className="min-h-[220px] w-full min-w-0 flex-1 overflow-hidden sm:min-h-[260px] lg:min-h-0">
                {chartBarData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartBarData}
                      barGap={-INGRESO_BAR_SIZE}
                      margin={{ top: 10, right: 4, left: -18, bottom: 0 }}
                    >
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#71717a" }} dy={10} />
                      <YAxis
                        width={28}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 8, fill: "#71717a" }}
                        tickFormatter={(val) => {
                          if (val === 0) return "0";
                          const k = val / 1000;
                          return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
                        }}
                      />
                      <RechartsTooltip
                        cursor={{ fill: "rgba(255,255,255,0.05)" }}
                        content={IngresoBarTooltip}
                      />
                      <Bar
                        dataKey="neto"
                        fill={INGRESO_BAR_PRECIO_COLOR}
                        barSize={INGRESO_BAR_SIZE}
                        shape={IngresoOverlayBarShape}
                      />
                      <Bar
                        dataKey="iva"
                        fill={INGRESO_BAR_IVA_COLOR}
                        barSize={INGRESO_BAR_SIZE}
                        shape={IngresoOverlayBarShape}
                      />
                      <Bar
                        dataKey="comision"
                        fill={INGRESO_BAR_COMISION_COLOR}
                        barSize={INGRESO_BAR_SIZE}
                        shape={IngresoOverlayBarShape}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                    No hay datos para mostrar
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ========== NORMAL USER VIEW: Only payment dates ========== */}
      {!isAdmin && (
        <>
          {!embedded ? (
            <header className="space-y-1 px-3 md:px-0">
              <button
                type="button"
                onClick={() => router.push("/kore/proyectos")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
              >
                <ArrowLeft className="size-3.5" />
                Volver
              </button>
              <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                Fechas de <span className="text-primary">Entrega</span>
              </h1>
              <p className="text-xs text-muted-foreground">
                Próximas fechas de pago programadas
              </p>
            </header>
          ) : null}
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/40 flex items-center justify-center border border-red-200 dark:border-red-900/30 shrink-0">
              <DashboardMorphIcon icon={CalendarDays} iconActive={Calendar} size={16} className="text-celeste-kore" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-widest">Fechas de Entrega</h3>
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Próximas fechas de pago programadas</p>
            </div>
          </div>

          {proyectosConFecha.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border-t border-border/30">
              <p className="text-sm">No hay fechas de entrega programadas.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {proyectosConFecha.map((p) => {
                const days = getDaysUntil(p.fecha_entrega);
                const isPast = days < 0;
                const isToday = days === 0;
                const isUrgent = days > 0 && days <= 7;

                return (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border border-border bg-zinc-50 p-4 shadow-none transition-all duration-300 hover:bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-800/40 dark:hover:bg-zinc-800/70">
                    <div className="flex items-center gap-4">
                      <code className="text-xs font-mono font-bold text-celeste-kore bg-celeste-kore/10 px-2 py-1 rounded border border-celeste-kore/20">{getCode(p.id)}</code>
                      <div>
                        <p className="font-bold text-sm text-foreground">{p.nombre}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.cliente_nombre || "Sin cliente"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <ProyectoEstadoBadge estado={p.estado} className="hidden sm:inline-flex" />
                      <div className="text-right">
                        <p className="text-sm font-bold">{formatDate(p.fecha_entrega)}</p>
                        <p className={`text-[10px] font-bold ${isPast ? 'text-celeste-kore' :
                            isToday ? 'text-red-400' :
                              isUrgent ? 'text-azul-kore' :
                                'text-muted-foreground'
                          }`}>
                          {isPast ? `Vencido hace ${Math.abs(days)} días` :
                            isToday ? 'Hoy' :
                              `En ${days} días`}
                        </p>
                      </div>
                      <div className={`w-3 h-3 rounded-full ${isPast ? 'bg-celeste-kore' :
                          isToday ? 'bg-red-400' :
                            isUrgent ? 'bg-azul-kore' :
                              'bg-celeste-kore'
                        }`} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        </>
      )}



      <QRProyecto
        isOpen={!!qrProyecto}
        proyecto={qrProyecto}
        onClose={() => setQrProyecto(null)}
        onSuccess={refetch}
      />
        </>
      )}
    </div>
  );
}


