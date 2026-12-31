import { PrismaClient } from '@prisma/client';
import { DEFAULT_INSTALL_CHECKLIST } from '../src/lib/d2c/delivery-rules';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Dfurn launch operational data...');

  const admin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true, name: true },
  });
  const actorId = admin?.id || 'system-seed';
  const actorName = admin?.name || 'System Seed';

  // 1. Raw Materials (idempotent by unique code)
  const rawMaterials = [
    {
      code: 'RM-PLY-18',
      name: '18mm BWR Marine Grade Plywood (8x4)',
      category: 'Board',
      uom: 'Sheets',
      reorderLevel: 25,
      minOrderQty: 20,
      leadTimeDays: 4,
      unitCostPaise: 245000,
      supplierName: 'CenturyPly Regional Depot',
      initQty: 60,
    },
    {
      code: 'RM-TEAK-KD',
      name: 'Kiln-Dried Seasoned Teak Timber',
      category: 'Board',
      uom: 'CuFt',
      reorderLevel: 30,
      minOrderQty: 25,
      leadTimeDays: 7,
      unitCostPaise: 320000,
      supplierName: 'Saurashtra Timber Mart',
      initQty: 85,
    },
    {
      code: 'RM-ALU-PC',
      name: 'Outdoor Powder-Coated Aluminum Frame Tube',
      category: 'Metal',
      uom: 'Meters',
      reorderLevel: 50,
      minOrderQty: 50,
      leadTimeDays: 5,
      unitCostPaise: 42000,
      supplierName: 'Jindal Extrusions Gujarat',
      initQty: 140,
    },
    {
      code: 'RM-FOAM-40D',
      name: '40D High-Resilience PU Cushion Foam',
      category: 'Foam',
      uom: 'Sheets',
      reorderLevel: 20,
      minOrderQty: 15,
      leadTimeDays: 3,
      unitCostPaise: 185000,
      supplierName: 'Sleepwell Industrial',
      initQty: 18, // Intentionally slightly below reorder so Low Stock badge is visible for demo/testing
    },
    {
      code: 'RM-HNG-SC',
      name: 'Hettich Soft-Close Concealed Hinges & Brackets',
      category: 'Hardware',
      uom: 'Pairs',
      reorderLevel: 40,
      minOrderQty: 50,
      leadTimeDays: 3,
      unitCostPaise: 34000,
      supplierName: 'Hettich Hardware Hub',
      initQty: 120,
    },
    {
      code: 'RM-CRATE-PKG',
      name: 'Corner Wooden Crating & Tension Strap Kit',
      category: 'Packaging',
      uom: 'Kits',
      reorderLevel: 15,
      minOrderQty: 20,
      leadTimeDays: 2,
      unitCostPaise: 65000,
      supplierName: 'GIDC Packaging Works',
      initQty: 42,
    },
  ];

  for (const rm of rawMaterials) {
    const existing = await prisma.rawMaterial.findUnique({ where: { code: rm.code } });
    if (!existing) {
      const created = await prisma.rawMaterial.create({
        data: {
          code: rm.code,
          name: rm.name,
          category: rm.category,
          uom: rm.uom,
          reorderLevel: rm.reorderLevel,
          minOrderQty: rm.minOrderQty,
          leadTimeDays: rm.leadTimeDays,
          unitCostPaise: rm.unitCostPaise,
          supplierName: rm.supplierName,
          isActive: true,
        },
      });
      await prisma.rawMaterialStockEntry.create({
        data: {
          materialId: created.id,
          qty: rm.initQty,
          entryType: 'INWARD',
          referenceType: 'MANUAL',
          unitCostPaise: rm.unitCostPaise,
          note: 'Initial launch stock inward',
          createdById: actorId,
          createdByName: actorName,
        },
      });
    }
  }

  // 2. Logistics Partners, Crew & Vehicles
  let partner = await prisma.d2cLogisticsPartner.findFirst({
    where: { name: "D'furn White-Glove Fleet" },
  });
  if (!partner) {
    partner = await prisma.d2cLogisticsPartner.create({
      data: {
        name: "D'furn White-Glove Fleet",
        kind: 'install',
        covers: 'Ahmedabad · Gandhinagar · Vadodara · Surat',
        rate: 'Included in delivery tier',
        contact: '+91 98980 11220',
        active: true,
      },
    });
  }

  const partner3p = await prisma.d2cLogisticsPartner.findFirst({
    where: { name: 'Western Metro Freight Lines' },
  });
  if (!partner3p) {
    await prisma.d2cLogisticsPartner.create({
      data: {
        name: 'Western Metro Freight Lines',
        kind: 'transport',
        covers: 'Mumbai · Pune · Bengaluru · Delhi NCR',
        rate: 'Per CBM contract',
        contact: '+91 98250 44551',
        active: true,
      },
    });
  }

  const crewDefs = [
    {
      name: 'Rameshbhai Solanki',
      role: 'both',
      mobile: '9825100101',
      areas: 'Ahmedabad West · SG Highway · Bodakdev',
      licence: 'GJ01-2021-009412',
      licenceTo: '2028-08-31',
    },
    {
      name: 'Suresh Prajapati',
      role: 'fitter',
      mobile: '9825100102',
      areas: 'Ahmedabad · Gandhinagar · GIFT City',
      licence: '',
      licenceTo: null,
    },
    {
      name: 'Mahesh Chauhan',
      role: 'driver',
      mobile: '9825100103',
      areas: 'Vadodara · Surat · Anand',
      licence: 'GJ01-2020-004811',
      licenceTo: '2028-05-15',
    },
  ];
  const crewIds: string[] = [];
  for (const c of crewDefs) {
    let row = await prisma.d2cLogisticsCrew.findFirst({ where: { name: c.name } });
    if (!row) {
      row = await prisma.d2cLogisticsCrew.create({
        data: { ...c, partnerId: partner.id, active: true },
      });
    }
    crewIds.push(row.id);
  }

  const vehiclesDefs = [
    {
      number: 'GJ01DF4401',
      kind: 'Closed 14ft Container Tempo',
      fits: 'Up to 3 Sofas + 2 Tables',
      insuranceTo: '2027-12-31',
      pucTo: '2027-06-30',
    },
    {
      number: 'GJ01DF8820',
      kind: 'Bolero Pickup (Covered Tarpaulin)',
      fits: '1 Sofa Set or Outdoor Lounge',
      insuranceTo: '2027-10-15',
      pucTo: '2027-05-31',
    },
  ];
  let primaryVehicleId: string | null = null;
  for (const v of vehiclesDefs) {
    const row = await prisma.d2cLogisticsVehicle.upsert({
      where: { number: v.number },
      create: { ...v, active: true },
      update: {},
    });
    if (!primaryVehicleId) primaryVehicleId = row.id;
  }

  // 3. Ensure existing out_for_installation order has a rich installAssignment
  const activeOrder = await prisma.d2cOrder.findFirst({
    where: { status: { in: ['out_for_installation', 'confirmed', 'in_production', 'ready_to_ship'] } },
    orderBy: { placedAt: 'desc' },
  });
  if (activeOrder) {
    await prisma.d2cInstallAssignment.upsert({
      where: { orderId: activeOrder.id },
      create: {
        orderId: activeOrder.id,
        crewIds: crewIds.slice(0, 2),
        vehicleId: primaryVehicleId,
        partnerId: partner.id,
        status: activeOrder.status === 'out_for_installation' ? 'in_transit' : 'scheduled',
        deliveryOtpCode: '4821',
        checklistJson: DEFAULT_INSTALL_CHECKLIST as unknown as object,
        dispatchedAt: activeOrder.status === 'out_for_installation' ? new Date() : null,
        updatedById: actorId,
        updatedByName: actorName,
      },
      update: {},
    });
  }

  // 4. Seed realistic sample Quotations if none exist yet (so /quotations and /app/quotations are immediately showcase-ready)
  const existingQuotes = await prisma.quotation.count();
  if (existingQuotes === 0) {
    const enq = await prisma.enquiry.findFirst({
      where: {
        stage: 'Qualified',
        outcome: 'Open',
        enquiryNumber: { not: 'DF_ENQ_15102026_02' },
      },
      include: { client: true },
      orderBy: { enquiryNumber: 'asc' },
    });
    if (enq && enq.client) {
      const qCode = 'DF/Q/2026-27/0001';
      const createdQuote = await prisma.quotation.create({
        data: {
          quotationNumber: qCode,
          code: qCode,
          enquiryCode: enq.enquiryNumber,
          clientId: enq.clientId,
          enquiryId: enq.id,
          salespersonId: enq.salespersonId,
          salespersonName: enq.salespersonName || 'Pooja Verma',
          currentVersionNo: 1,
          status: 'Admin Approval Required',
          totalAmount: 224200,
        },
      });
      const ver = await prisma.quotationVersion.create({
        data: {
          quotationId: createdQuote.id,
          versionNo: 1,
          versionCode: `${qCode}-v0`,
          status: 'Admin Approval Required',
          grossTotal: 200000,
          overallDiscountType: 'flat',
          overallDiscountVal: 10000,
          overallDiscountAmt: 10000,
          discountedGross: 190000,
          extraCostsTotal: 0,
          gstApplicable: true,
          gstRatePct: 18,
          gstAmount: 34200,
          grandTotal: 224200,
          createdById: actorId,
          createdByName: actorName,
          submittedAt: new Date(),
          verifiedById: actorId,
          verifiedByName: actorName,
          verifiedAt: new Date(),
        },
      });
      await prisma.quotationItem.createMany({
        data: [
          {
            quotationId: createdQuote.id,
            versionId: ver.id,
            description: 'Executive Modular Workstation Cluster (4-Seater)',
            quantity: 2,
            unitPrice: 75000,
            total: 150000,
            expectedDimensions: 'L 2400 × B 1200 × H 750 mm',
            materialPreference: '18mm Prelam MDF + Powder-Coated Frame',
          },
          {
            quotationId: createdQuote.id,
            versionId: ver.id,
            description: 'Mobile 3-Drawer Pedestal Unit',
            quantity: 4,
            unitPrice: 12500,
            total: 50000,
            expectedDimensions: 'L 450 × B 500 × H 620 mm',
            materialPreference: '18mm Marine Ply + Merino Laminate',
          },
        ],
      });
      await prisma.enquiry.update({
        where: { id: enq.id },
        data: { stage: 'Quoted', status: 'IN_PROGRESS' },
      });
    }
  }

  console.log('Launch operational seed complete.');
}

main()
  .catch((err) => {
    console.error('Launch operational seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
