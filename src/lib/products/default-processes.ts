import { prisma } from '@/lib/prisma';

export interface DefaultProcessSeed {
  code: string;
  name: string;
  deptName: string;
  deptCode: string;
  categoryTag: string;
  defaultMinutes: number;
  laborCostInr: number;
  energyCostInr: number;
  description: string;
  sortOrder: number;
}

export const DEFAULT_PRODUCTION_DEPARTMENTS = [
  { name: 'Carpentry', code: 'DEP-CARP', isProduction: true },
  { name: 'Edge Banding', code: 'DEP-EDGE', isProduction: true },
  { name: 'Metal Fabrication', code: 'DEP-FAB', isProduction: true },
  { name: 'Finishing & Polish', code: 'DEP-POL', isProduction: true },
  { name: 'Upholstery & Tailoring', code: 'DEP-UPH', isProduction: true },
  { name: 'Assembly', code: 'DEP-ASSM', isProduction: true },
  { name: 'Packaging & QC', code: 'DEP-PACK', isProduction: true },
];

export const DEFAULT_MANUFACTURING_PROCESSES: DefaultProcessSeed[] = [
  {
    code: 'PRC-CARP-01',
    name: 'Panel Sizing & Beam Saw Cutting',
    deptName: 'Carpentry',
    deptCode: 'DEP-CARP',
    categoryTag: 'Cutting',
    defaultMinutes: 35,
    laborCostInr: 220,
    energyCostInr: 65,
    description: 'Precision sheet cutting from HDHMR, plywood, or solid timber blanks per cut-list.',
    sortOrder: 10,
  },
  {
    code: 'PRC-CARP-02',
    name: 'CNC Routing & Boring',
    deptName: 'Carpentry',
    deptCode: 'DEP-CARP',
    categoryTag: 'Cutting',
    defaultMinutes: 40,
    laborCostInr: 280,
    energyCostInr: 110,
    description: 'Multi-axis CNC pocket routing, dowel boring, and hinge cup drilling.',
    sortOrder: 20,
  },
  {
    code: 'PRC-CARP-03',
    name: 'Solid Wood Seasoning & Joinery',
    deptName: 'Carpentry',
    deptCode: 'DEP-CARP',
    categoryTag: 'Joinery',
    defaultMinutes: 60,
    laborCostInr: 420,
    energyCostInr: 45,
    description: 'Tenon-mortise frame joinery, finger jointing, and structural clamping for sofa frames.',
    sortOrder: 30,
  },
  {
    code: 'PRC-EDGE-01',
    name: 'Automatic PVC Edge Banding',
    deptName: 'Edge Banding',
    deptCode: 'DEP-EDGE',
    categoryTag: 'Edge Banding',
    defaultMinutes: 25,
    laborCostInr: 160,
    energyCostInr: 55,
    description: 'EVA/PUR hot-melt edge banding (0.8mm or 2mm) with corner rounding.',
    sortOrder: 40,
  },
  {
    code: 'PRC-EDGE-02',
    name: 'Laminate Cold Pressing & Trimming',
    deptName: 'Edge Banding',
    deptCode: 'DEP-EDGE',
    categoryTag: 'Lamination',
    defaultMinutes: 45,
    laborCostInr: 250,
    energyCostInr: 40,
    description: 'High-pressure laminate cold/hot press bonding and flush trimming.',
    sortOrder: 50,
  },
  {
    code: 'PRC-FAB-01',
    name: 'MS / Aluminium Tube Cutting & Bending',
    deptName: 'Metal Fabrication',
    deptCode: 'DEP-FAB',
    categoryTag: 'Metalwork',
    defaultMinutes: 35,
    laborCostInr: 240,
    energyCostInr: 75,
    description: 'CNC mandrel tube bending and miter saw cutting for legs and outdoor frames.',
    sortOrder: 60,
  },
  {
    code: 'PRC-FAB-02',
    name: 'TIG / MIG Structural Welding',
    deptName: 'Metal Fabrication',
    deptCode: 'DEP-FAB',
    categoryTag: 'Metalwork',
    defaultMinutes: 50,
    laborCostInr: 380,
    energyCostInr: 120,
    description: 'Full-seam TIG/MIG welding on steel or aluminium base structures in fixture jigs.',
    sortOrder: 70,
  },
  {
    code: 'PRC-FAB-03',
    name: 'Weld Grinding, Descaling & Phosphating',
    deptName: 'Metal Fabrication',
    deptCode: 'DEP-FAB',
    categoryTag: 'Metalwork',
    defaultMinutes: 30,
    laborCostInr: 190,
    energyCostInr: 50,
    description: 'Seamless weld buffing and pre-treatment before powder coating.',
    sortOrder: 80,
  },
  {
    code: 'PRC-POL-01',
    name: 'Electrostatic Powder Coating & Oven Curing',
    deptName: 'Finishing & Polish',
    deptCode: 'DEP-POL',
    categoryTag: 'Finishing',
    defaultMinutes: 45,
    laborCostInr: 290,
    energyCostInr: 140,
    description: 'Matte or textured outdoor-grade powder spray coat cured at 200 C.',
    sortOrder: 90,
  },
  {
    code: 'PRC-POL-02',
    name: 'PU Sanding, Sealer & Matte Topcoat',
    deptName: 'Finishing & Polish',
    deptCode: 'DEP-POL',
    categoryTag: 'Finishing',
    defaultMinutes: 65,
    laborCostInr: 450,
    energyCostInr: 60,
    description: 'Multi-coat polyurethane sanding and dust-free spray booth topcoat for veneer/solid wood.',
    sortOrder: 100,
  },
  {
    code: 'PRC-UPH-01',
    name: 'Elastic Webbing & High-Density Foam Bonding',
    deptName: 'Upholstery & Tailoring',
    deptCode: 'DEP-UPH',
    categoryTag: 'Upholstery',
    defaultMinutes: 50,
    laborCostInr: 340,
    energyCostInr: 25,
    description: 'Tension webbing installation, zig-zag springs, and layered 32-40D PU foam shaping.',
    sortOrder: 110,
  },
  {
    code: 'PRC-UPH-02',
    name: 'Fabric Pattern Cutting & Industrial Stitching',
    deptName: 'Upholstery & Tailoring',
    deptCode: 'DEP-UPH',
    categoryTag: 'Upholstery',
    defaultMinutes: 75,
    laborCostInr: 520,
    energyCostInr: 35,
    description: 'CAD/marker pattern cutting, piping, overlock, and double-needle seam stitching.',
    sortOrder: 120,
  },
  {
    code: 'PRC-UPH-03',
    name: 'Final Upholstering & Cushion Stuffing',
    deptName: 'Upholstery & Tailoring',
    deptCode: 'DEP-UPH',
    categoryTag: 'Upholstery',
    defaultMinutes: 80,
    laborCostInr: 560,
    energyCostInr: 20,
    description: 'Tension stapling onto seasoned frame, microfiber cushion filling, and steam finishing.',
    sortOrder: 130,
  },
  {
    code: 'PRC-UPH-04',
    name: 'Outdoor Rope / Wicker Hand Weaving',
    deptName: 'Upholstery & Tailoring',
    deptCode: 'DEP-UPH',
    categoryTag: 'Upholstery',
    defaultMinutes: 120,
    laborCostInr: 780,
    energyCostInr: 10,
    description: 'Marine-grade braided polypropylene rope or UV HDPE wicker tension weaving.',
    sortOrder: 140,
  },
  {
    code: 'PRC-ASSM-01',
    name: 'Sub-Assembly & Hardware Fitting',
    deptName: 'Assembly',
    deptCode: 'DEP-ASSM',
    categoryTag: 'Assembly',
    defaultMinutes: 40,
    laborCostInr: 260,
    energyCostInr: 20,
    description: 'Hettich/Blum channels, soft-close hinges, legs, levelers, and knock-down insert assembly.',
    sortOrder: 150,
  },
  {
    code: 'PRC-ASSM-02',
    name: 'Full Trial Assembly & Fitment Check',
    deptName: 'Assembly',
    deptCode: 'DEP-ASSM',
    categoryTag: 'Assembly',
    defaultMinutes: 35,
    laborCostInr: 230,
    energyCostInr: 15,
    description: 'Factory floor mock-up to confirm alignment, gaps, and diagonal squareness.',
    sortOrder: 160,
  },
  {
    code: 'PRC-PACK-01',
    name: '12-Point QC Inspection & Cleaning',
    deptName: 'Packaging & QC',
    deptCode: 'DEP-PACK',
    categoryTag: 'QC',
    defaultMinutes: 25,
    laborCostInr: 180,
    energyCostInr: 10,
    description: 'Dimension audit (L x B x H mm), shade verification, hardware count, and surface detailing.',
    sortOrder: 170,
  },
  {
    code: 'PRC-PACK-02',
    name: 'EPE Foam Wrapping & 5-Ply Corrugated Packing',
    deptName: 'Packaging & QC',
    deptCode: 'DEP-PACK',
    categoryTag: 'Packaging',
    defaultMinutes: 30,
    laborCostInr: 170,
    energyCostInr: 15,
    description: 'Corner guards, bubble/EPE wrap, shrink wrap, and strapping with SKU dispatch barcode.',
    sortOrder: 180,
  },
];

export async function ensureDefaultProcessesSeeded() {
  const existingCount = await prisma.manufacturingProcess.count();
  if (existingCount > 0) return;

  for (const dep of DEFAULT_PRODUCTION_DEPARTMENTS) {
    await prisma.department.upsert({
      where: { name: dep.name },
      create: dep,
      update: { isProduction: true },
    });
  }

  const depts = await prisma.department.findMany({ select: { id: true, name: true } });
  const deptByName = new Map(depts.map((d) => [d.name, d.id]));

  const rows = DEFAULT_MANUFACTURING_PROCESSES.map((p) => {
    const departmentId = deptByName.get(p.deptName);
    if (!departmentId) return null;
    return {
      code: p.code,
      name: p.name,
      departmentId,
      categoryTag: p.categoryTag,
      defaultMinutes: p.defaultMinutes,
      laborCostInr: p.laborCostInr,
      energyCostInr: p.energyCostInr,
      description: p.description,
      sortOrder: p.sortOrder,
      isActive: true,
    };
  }).filter((r): r is NonNullable<typeof r> => Boolean(r));

  if (rows.length > 0) {
    await prisma.manufacturingProcess.createMany({
      data: rows,
      skipDuplicates: true,
    });
  }
}
